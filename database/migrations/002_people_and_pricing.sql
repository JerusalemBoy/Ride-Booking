-- Passengers, drivers, vehicles, pricing and revenue models.
CREATE TABLE passengers (
  user_id      uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  rating_sum   integer NOT NULL DEFAULT 0,
  rating_count integer NOT NULL DEFAULT 0,
  credit_minor bigint NOT NULL DEFAULT 0 CHECK (credit_minor >= 0)
);

CREATE TABLE saved_places (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id  uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label    text NOT NULL CHECK (length(label) BETWEEN 1 AND 40),
  address  text NOT NULL,
  location geography(Point,4326) NOT NULL,
  UNIQUE (user_id, label)
);

CREATE TABLE emergency_contacts (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone     text NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{6,14}$'),
  UNIQUE (user_id, phone)
);

CREATE TYPE verification_status AS ENUM ('incomplete','pending','approved','rejected','suspended');

CREATE TABLE drivers (
  user_id             uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  city_id             uuid NOT NULL REFERENCES cities(id),
  verification_status verification_status NOT NULL DEFAULT 'incomplete',
  status_note         text NOT NULL DEFAULT '',
  is_online           boolean NOT NULL DEFAULT false,
  rating_sum          integer NOT NULL DEFAULT 0,
  rating_count        integer NOT NULL DEFAULT 0,
  payout_account_ref  text,              -- token held by the payout provider, never bank details
  approved_at         timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT is_online OR verification_status = 'approved')
);
CREATE INDEX drivers_verification_idx ON drivers (verification_status);

CREATE TABLE document_types (
  country_code    char(2) NOT NULL REFERENCES countries(code),
  code            text NOT NULL,
  name            text NOT NULL,
  is_mandatory    boolean NOT NULL DEFAULT true,
  requires_expiry boolean NOT NULL DEFAULT false,
  PRIMARY KEY (country_code, code)
);

CREATE TYPE review_status AS ENUM ('pending','approved','rejected');

CREATE TABLE driver_documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id     uuid NOT NULL REFERENCES drivers(user_id) ON DELETE CASCADE,
  country_code  char(2) NOT NULL,
  type_code     text NOT NULL,
  storage_key   text NOT NULL,
  mime_type     text NOT NULL,
  number_last4  text CHECK (length(number_last4) <= 4),
  expires_on    date,
  status        review_status NOT NULL DEFAULT 'pending',
  review_note   text NOT NULL DEFAULT '',
  reviewed_by   uuid REFERENCES users(id),
  reviewed_at   timestamptz,
  is_current    boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (country_code, type_code) REFERENCES document_types(country_code, code)
);
CREATE UNIQUE INDEX driver_documents_current_uq ON driver_documents (driver_id, type_code) WHERE is_current;
CREATE INDEX driver_documents_expiry_idx ON driver_documents (expires_on) WHERE is_current AND status = 'approved';

CREATE TABLE vehicles (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id         uuid NOT NULL REFERENCES drivers(user_id) ON DELETE CASCADE,
  registration_no   text NOT NULL UNIQUE,
  make              text NOT NULL,
  model             text NOT NULL,
  colour            text NOT NULL,
  is_electric       boolean NOT NULL DEFAULT false,
  permit_expires_on date,
  status            review_status NOT NULL DEFAULT 'pending',
  is_active         boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX vehicles_one_active_uq ON vehicles (driver_id) WHERE is_active;

-- One vehicle can serve several categories, such as economy, electric and intercity.
CREATE TABLE vehicle_category_links (
  vehicle_id    uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  category_code text NOT NULL REFERENCES vehicle_categories(code),
  PRIMARY KEY (vehicle_id, category_code)
);

CREATE TABLE driver_locations (          -- latest position only
  driver_id  uuid PRIMARY KEY REFERENCES drivers(user_id) ON DELETE CASCADE,
  position   geography(Point,4326) NOT NULL,
  heading    real,
  speed_kmph real,
  is_simulated boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX driver_locations_position_gix ON driver_locations USING gist (position);

-- ---------- Pricing. Money is always an integer in minor units (paise, cents). ----------
CREATE TABLE pricing_rules (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id               uuid NOT NULL REFERENCES cities(id),
  category_code         text NOT NULL REFERENCES vehicle_categories(code),
  base_minor            integer NOT NULL CHECK (base_minor >= 0),
  included_metres       integer NOT NULL DEFAULT 0 CHECK (included_metres >= 0),
  per_km_minor          integer NOT NULL CHECK (per_km_minor >= 0),
  per_minute_minor      integer NOT NULL CHECK (per_minute_minor >= 0),
  minimum_minor         integer NOT NULL CHECK (minimum_minor >= 0),
  free_waiting_seconds  integer NOT NULL DEFAULT 180 CHECK (free_waiting_seconds >= 0),
  waiting_minute_minor  integer NOT NULL DEFAULT 0 CHECK (waiting_minute_minor >= 0),
  booking_fee_minor     integer NOT NULL DEFAULT 0 CHECK (booking_fee_minor >= 0),
  cancel_grace_seconds  integer NOT NULL DEFAULT 120 CHECK (cancel_grace_seconds >= 0),
  cancel_bps            integer NOT NULL DEFAULT 1000 CHECK (cancel_bps BETWEEN 0 AND 10000),
  cancel_max_minor      integer NOT NULL DEFAULT 10000 CHECK (cancel_max_minor >= 0),
  tax_bps               integer NOT NULL CHECK (tax_bps BETWEEN 0 AND 10000),
  commission_bps        integer NOT NULL CHECK (commission_bps BETWEEN 0 AND 10000),
  max_surge             numeric(4,2) NOT NULL DEFAULT 1.50 CHECK (max_surge >= 1),
  is_current            boolean NOT NULL DEFAULT true,
  created_by            uuid REFERENCES users(id),
  created_at            timestamptz NOT NULL DEFAULT now()
);
-- Prices are versioned: a change inserts a row, so past rides keep the rule they used.
CREATE UNIQUE INDEX pricing_rules_current_uq ON pricing_rules (city_id, category_code) WHERE is_current;

CREATE FUNCTION enforce_country_price_limits() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c countries%ROWTYPE;
BEGIN
  SELECT co.* INTO c FROM countries co JOIN cities ci ON ci.country_code = co.code WHERE ci.id = NEW.city_id;
  IF NEW.max_surge > c.max_surge THEN
    RAISE EXCEPTION 'surge limit % exceeds the country limit %', NEW.max_surge, c.max_surge USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.commission_bps > c.max_commission_bps THEN
    RAISE EXCEPTION 'commission % bps exceeds the country limit % bps', NEW.commission_bps, c.max_commission_bps USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER pricing_rules_limits BEFORE INSERT OR UPDATE ON pricing_rules FOR EACH ROW EXECUTE FUNCTION enforce_country_price_limits();

CREATE TABLE peak_windows (              -- local time in the city
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id       uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  label         text NOT NULL,
  days_of_week  smallint[] NOT NULL,     -- 0 = Sunday
  starts_at     time NOT NULL,
  ends_at       time NOT NULL CHECK (ends_at > starts_at),
  multiplier    numeric(4,2) NOT NULL CHECK (multiplier >= 1),
  is_active     boolean NOT NULL DEFAULT true
);

-- The most specific matching row wins: city + category, city, country + category, country.
CREATE TABLE revenue_models (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model         text NOT NULL CHECK (model IN ('commission','driver_daily','driver_weekly','driver_monthly','corporate','parcel','premium_booking','partnership')),
  country_code  char(2) NOT NULL REFERENCES countries(code),
  city_id       uuid REFERENCES cities(id),
  category_code text REFERENCES vehicle_categories(code),
  is_enabled    boolean NOT NULL,
  UNIQUE NULLS NOT DISTINCT (model, country_code, city_id, category_code)
);

CREATE TABLE subscription_plans (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id       uuid NOT NULL REFERENCES cities(id),
  period        text NOT NULL CHECK (period IN ('daily','weekly','monthly')),
  price_minor   integer NOT NULL CHECK (price_minor >= 0),
  is_active     boolean NOT NULL DEFAULT true
);
CREATE TABLE driver_subscriptions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id  uuid NOT NULL REFERENCES drivers(user_id) ON DELETE CASCADE,
  plan_id    uuid NOT NULL REFERENCES subscription_plans(id),
  starts_at  timestamptz NOT NULL,
  ends_at    timestamptz NOT NULL CHECK (ends_at > starts_at),
  status     text NOT NULL CHECK (status IN ('active','cancelled','expired'))
);
