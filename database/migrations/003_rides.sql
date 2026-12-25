-- Promotions, quotes, rides, the ride state machine, offers and safety.
CREATE TABLE promotions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code             text NOT NULL UNIQUE CHECK (code = upper(code)),
  title            text NOT NULL,
  country_code     char(2) NOT NULL REFERENCES countries(code),
  city_id          uuid REFERENCES cities(id),
  percent_bps      integer NOT NULL DEFAULT 0 CHECK (percent_bps BETWEEN 0 AND 10000),
  flat_minor       integer NOT NULL DEFAULT 0 CHECK (flat_minor >= 0),
  max_discount_minor integer NOT NULL CHECK (max_discount_minor > 0),
  min_fare_minor   integer NOT NULL DEFAULT 0,
  first_ride_only  boolean NOT NULL DEFAULT false,
  per_user_limit   integer NOT NULL DEFAULT 1 CHECK (per_user_limit > 0),
  total_limit      integer CHECK (total_limit > 0),
  starts_at        timestamptz NOT NULL DEFAULT now(),
  ends_at          timestamptz NOT NULL,
  is_active        boolean NOT NULL DEFAULT true,
  CHECK ((percent_bps > 0) <> (flat_minor > 0))
);

CREATE TABLE fare_quotes (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  passenger_id     uuid NOT NULL REFERENCES passengers(user_id) ON DELETE CASCADE,
  city_id          uuid NOT NULL REFERENCES cities(id),
  stops            jsonb NOT NULL,       -- [{address,lat,lng}], pickup first, destination last
  route            jsonb NOT NULL,       -- [[lat,lng], ...]
  distance_metres  integer NOT NULL CHECK (distance_metres > 0),
  duration_seconds integer NOT NULL CHECK (duration_seconds > 0),
  options          jsonb NOT NULL,       -- category code -> full breakdown and pricing rule id
  promotion_id     uuid REFERENCES promotions(id),
  scheduled_for    timestamptz,
  expires_at       timestamptz NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE ride_status AS ENUM (
  'requested','searching','driver_assigned','driver_approaching','driver_arrived','otp_verified',
  'ride_started','in_progress','completed','payment_pending','payment_completed','cancelled','disputed','refunded');
CREATE TYPE payment_method AS ENUM ('cash','upi','card','wallet');

CREATE TABLE rides (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code               text NOT NULL UNIQUE,   -- short reference for people
  quote_id           uuid NOT NULL UNIQUE REFERENCES fare_quotes(id), -- a quote books once
  passenger_id       uuid NOT NULL REFERENCES passengers(user_id),
  driver_id          uuid REFERENCES drivers(user_id),
  vehicle_id         uuid REFERENCES vehicles(id),
  city_id            uuid NOT NULL REFERENCES cities(id),
  category_code      text NOT NULL REFERENCES vehicle_categories(code),
  pricing_rule_id    uuid NOT NULL REFERENCES pricing_rules(id),
  promotion_id       uuid REFERENCES promotions(id),
  status             ride_status NOT NULL DEFAULT 'requested',
  pickup             geography(Point,4326) NOT NULL,
  pickup_address     text NOT NULL,
  dropoff            geography(Point,4326) NOT NULL,
  dropoff_address    text NOT NULL,
  route              jsonb NOT NULL,
  distance_metres    integer NOT NULL,
  duration_seconds   integer NOT NULL,
  currency           char(3) NOT NULL,
  fare               jsonb NOT NULL,         -- breakdown agreed at booking, final after completion
  total_minor        integer NOT NULL CHECK (total_minor >= 0),
  payment_method     payment_method NOT NULL,
  parcel             jsonb,                  -- {recipient_name, recipient_phone, description}
  otp_attempts       smallint NOT NULL DEFAULT 0,
  scheduled_for      timestamptz,
  search_started_at  timestamptz,
  search_radius_m    integer,
  next_dispatch_at   timestamptz,
  assigned_at        timestamptz,
  arrived_at         timestamptz,
  started_at         timestamptz,
  completed_at       timestamptz,
  cancelled_at       timestamptz,
  cancelled_by       text CHECK (cancelled_by IN ('passenger','driver','system','admin')),
  cancel_reason      text,
  is_demo            boolean NOT NULL DEFAULT false,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CHECK (driver_id IS NOT NULL OR status IN ('requested','searching','cancelled')),
  CHECK ((category_code = 'parcel') = (parcel IS NOT NULL))
);
CREATE TRIGGER rides_touch BEFORE UPDATE ON rides FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- The database itself refuses a second live ride for one driver or one passenger.
CREATE UNIQUE INDEX rides_one_live_per_driver_uq ON rides (driver_id)
  WHERE status IN ('driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress');
CREATE UNIQUE INDEX rides_one_live_per_passenger_uq ON rides (passenger_id)
  WHERE status IN ('searching','driver_assigned','driver_approaching','driver_arrived','otp_verified','ride_started','in_progress');
CREATE INDEX rides_dispatch_idx ON rides (next_dispatch_at) WHERE status IN ('requested','searching');
CREATE INDEX rides_passenger_idx ON rides (passenger_id, created_at DESC);
CREATE INDEX rides_driver_idx ON rides (driver_id, created_at DESC);
CREATE INDEX rides_city_status_idx ON rides (city_id, status, created_at DESC);
CREATE INDEX rides_created_idx ON rides (created_at DESC);
CREATE INDEX rides_pickup_gix ON rides USING gist (pickup);

CREATE TABLE ride_stops (                -- intermediate stops only
  ride_id  uuid NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 3),
  address  text NOT NULL,
  location geography(Point,4326) NOT NULL,
  PRIMARY KEY (ride_id, position)
);

-- ---------- State machine ----------
CREATE TABLE ride_transitions (
  from_status ride_status NOT NULL,
  to_status   ride_status NOT NULL,
  PRIMARY KEY (from_status, to_status)
);
INSERT INTO ride_transitions VALUES
  ('requested','searching'), ('requested','cancelled'),
  ('searching','driver_assigned'), ('searching','cancelled'),
  ('driver_assigned','driver_approaching'), ('driver_assigned','searching'), ('driver_assigned','cancelled'),
  ('driver_approaching','driver_arrived'), ('driver_approaching','searching'), ('driver_approaching','cancelled'),
  ('driver_arrived','otp_verified'), ('driver_arrived','searching'), ('driver_arrived','cancelled'),
  ('otp_verified','ride_started'), ('otp_verified','cancelled'),
  ('ride_started','in_progress'), ('ride_started','completed'),
  ('in_progress','completed'),
  ('completed','payment_pending'),
  ('payment_pending','payment_completed'), ('payment_pending','disputed'),
  ('payment_completed','disputed'), ('payment_completed','refunded'),
  ('disputed','payment_completed'), ('disputed','payment_pending'), ('disputed','refunded');

CREATE TABLE ride_status_history (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ride_id     uuid NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  from_status ride_status,
  to_status   ride_status NOT NULL,
  actor       text NOT NULL DEFAULT 'system',
  created_at  timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX ride_status_history_ride_idx ON ride_status_history (ride_id, id);

CREATE FUNCTION ride_status_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status = OLD.status THEN RETURN NEW; END IF;
    IF NOT EXISTS (SELECT 1 FROM ride_transitions WHERE from_status = OLD.status AND to_status = NEW.status) THEN
      RAISE EXCEPTION 'invalid ride transition % -> %', OLD.status, NEW.status USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  INSERT INTO ride_status_history (ride_id, from_status, to_status, actor)
  VALUES (NEW.id, CASE WHEN TG_OP = 'UPDATE' THEN OLD.status END, NEW.status,
          coalesce(nullif(current_setting('navuka.actor', true), ''), 'system'));
  RETURN NEW;
END $$;
CREATE TRIGGER rides_status_guard AFTER INSERT OR UPDATE OF status ON rides FOR EACH ROW EXECUTE FUNCTION ride_status_guard();

-- ---------- Matching ----------
CREATE TYPE offer_status AS ENUM ('pending','accepted','rejected','expired','superseded');
CREATE TABLE ride_offers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id         uuid NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  driver_id       uuid NOT NULL REFERENCES drivers(user_id) ON DELETE CASCADE,
  status          offer_status NOT NULL DEFAULT 'pending',
  distance_metres integer NOT NULL,
  eta_seconds     integer NOT NULL,
  expires_at      timestamptz NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  responded_at    timestamptz,
  UNIQUE (ride_id, driver_id)
);
CREATE UNIQUE INDEX ride_offers_one_pending_uq ON ride_offers (driver_id) WHERE status = 'pending';
CREATE INDEX ride_offers_ride_idx ON ride_offers (ride_id, status);

CREATE TABLE ride_track_points (
  ride_id     uuid NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  recorded_at timestamptz NOT NULL,
  position    geography(Point,4326) NOT NULL,
  PRIMARY KEY (ride_id, recorded_at)
);

CREATE TABLE ride_messages (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ride_id    uuid NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  sender_id  uuid NOT NULL REFERENCES users(id),
  body       text NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ride_messages_ride_idx ON ride_messages (ride_id, id);

CREATE TABLE trip_shares (
  token_hash text PRIMARY KEY,
  ride_id    uuid NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

-- ---------- Feedback, safety, support ----------
CREATE TABLE ratings (
  ride_id    uuid NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
  rater_id   uuid NOT NULL REFERENCES users(id),
  ratee_id   uuid NOT NULL REFERENCES users(id),
  stars      smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ride_id, rater_id)
);
CREATE TABLE reviews (
  ride_id   uuid NOT NULL,
  rater_id  uuid NOT NULL,
  body      text NOT NULL CHECK (length(body) BETWEEN 1 AND 1000),
  is_hidden boolean NOT NULL DEFAULT false,
  PRIMARY KEY (ride_id, rater_id),
  FOREIGN KEY (ride_id, rater_id) REFERENCES ratings(ride_id, rater_id) ON DELETE CASCADE
);
CREATE TABLE driver_blocks (
  passenger_id uuid NOT NULL REFERENCES passengers(user_id) ON DELETE CASCADE,
  driver_id    uuid NOT NULL REFERENCES drivers(user_id) ON DELETE CASCADE,
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (passenger_id, driver_id)
);
CREATE TABLE emergency_incidents (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id     uuid NOT NULL REFERENCES rides(id),
  reporter_id uuid NOT NULL REFERENCES users(id),
  kind        text NOT NULL CHECK (kind IN ('sos','suspicious_activity','accident','other')),
  note        text NOT NULL DEFAULT '',
  position    geography(Point,4326),
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open','acknowledged','resolved')),
  handled_by  uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX emergency_incidents_open_idx ON emergency_incidents (created_at DESC) WHERE status <> 'resolved';
CREATE TABLE support_tickets (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users(id),
  ride_id    uuid REFERENCES rides(id),
  kind       text NOT NULL CHECK (kind IN ('question','complaint','dispute')),
  subject    text NOT NULL,
  body       text NOT NULL,
  status     text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolution text NOT NULL DEFAULT '',
  handled_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX support_tickets_open_idx ON support_tickets (created_at DESC) WHERE status = 'open';
