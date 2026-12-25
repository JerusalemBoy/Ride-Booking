-- Payments, driver ledger, payouts, referrals and notifications.
CREATE TYPE payment_status AS ENUM ('pending','succeeded','refunded');

CREATE TABLE payments (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id      uuid NOT NULL UNIQUE REFERENCES rides(id),
  passenger_id uuid NOT NULL REFERENCES passengers(user_id),
  method       payment_method NOT NULL,
  amount_minor integer NOT NULL CHECK (amount_minor >= 0),
  currency     char(3) NOT NULL,
  status       payment_status NOT NULL DEFAULT 'pending',
  paid_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payments_passenger_idx ON payments (passenger_id, created_at DESC);

CREATE TABLE payment_transactions (      -- one row per attempt at the gateway
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id       uuid NOT NULL REFERENCES payments(id),
  gateway          text NOT NULL CHECK (gateway IN ('cash','simulated','razorpay','stripe')),
  gateway_order_id text NOT NULL UNIQUE,
  gateway_payment_id text UNIQUE,
  amount_minor     integer NOT NULL CHECK (amount_minor >= 0),
  status           text NOT NULL DEFAULT 'created' CHECK (status IN ('created','succeeded','failed')),
  failure_reason   text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_transactions_payment_idx ON payment_transactions (payment_id);
CREATE UNIQUE INDEX payment_transactions_one_success_uq ON payment_transactions (payment_id) WHERE status = 'succeeded';
CREATE TRIGGER payment_transactions_touch BEFORE UPDATE ON payment_transactions FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE webhook_events (            -- makes webhook delivery idempotent
  gateway     text NOT NULL,
  event_id    text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (gateway, event_id)
);

CREATE TABLE refunds (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id   uuid NOT NULL UNIQUE REFERENCES payments(id),
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  reason       text NOT NULL,
  destination  text NOT NULL CHECK (destination IN ('gateway','credit')),
  is_simulated boolean NOT NULL,
  approved_by  uuid NOT NULL REFERENCES users(id),
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- A late-cancellation fee is added to the passenger's next fare, as its own line.
CREATE TABLE cancellation_charges (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id           uuid NOT NULL UNIQUE REFERENCES rides(id),
  passenger_id      uuid NOT NULL REFERENCES passengers(user_id),
  driver_id         uuid NOT NULL REFERENCES drivers(user_id),
  amount_minor      integer NOT NULL CHECK (amount_minor > 0),
  currency          char(3) NOT NULL,
  billed_ride_id    uuid REFERENCES rides(id),
  collected_at      timestamptz,
  waived_at         timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cancellation_charges_due_idx ON cancellation_charges (passenger_id) WHERE collected_at IS NULL AND waived_at IS NULL;

-- Append-only ledger. A driver's balance is the sum of the amounts.
CREATE TABLE driver_earnings (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  driver_id    uuid NOT NULL REFERENCES drivers(user_id),
  ride_id      uuid REFERENCES rides(id),
  payout_id    uuid,
  kind         text NOT NULL CHECK (kind IN ('fare','commission','cash_collected','cancellation_fee','bonus','subscription','payout','adjustment')),
  amount_minor integer NOT NULL,
  currency     char(3) NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX driver_earnings_driver_idx ON driver_earnings (driver_id, created_at DESC);
CREATE UNIQUE INDEX driver_earnings_once_per_ride_uq ON driver_earnings (ride_id, kind)
  WHERE ride_id IS NOT NULL AND kind IN ('fare','commission','cash_collected','cancellation_fee');
CREATE TRIGGER driver_earnings_append_only BEFORE UPDATE OR DELETE ON driver_earnings FOR EACH ROW EXECUTE FUNCTION forbid_change();

CREATE TABLE driver_payouts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id    uuid NOT NULL REFERENCES drivers(user_id),
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  currency     char(3) NOT NULL,
  status       text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','paid','rejected')),
  is_simulated boolean NOT NULL,
  handled_by   uuid REFERENCES users(id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  settled_at   timestamptz
);
CREATE UNIQUE INDEX driver_payouts_one_open_uq ON driver_payouts (driver_id) WHERE status = 'requested';
ALTER TABLE driver_earnings ADD FOREIGN KEY (payout_id) REFERENCES driver_payouts(id);

CREATE TABLE referrals (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id   uuid NOT NULL REFERENCES users(id),
  referred_id   uuid NOT NULL UNIQUE REFERENCES users(id),
  reward_minor  integer NOT NULL DEFAULT 0,
  rewarded_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (referrer_id <> referred_id)
);

CREATE TABLE notifications (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         text NOT NULL,
  params       jsonb NOT NULL DEFAULT '{}',   -- the app renders the text in the user's language
  ride_id      uuid REFERENCES rides(id) ON DELETE CASCADE,
  read_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON notifications (user_id, id DESC);

CREATE TABLE notification_preferences (
  user_id   uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  push      boolean NOT NULL DEFAULT true,
  sms       boolean NOT NULL DEFAULT true,
  email     boolean NOT NULL DEFAULT true,
  marketing boolean NOT NULL DEFAULT false     -- opt-in
);

CREATE TABLE outbound_messages (         -- SMS, email and push outside the app
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  channel     text NOT NULL CHECK (channel IN ('sms','email','push')),
  destination text NOT NULL,
  body        text NOT NULL,
  provider    text NOT NULL,
  status      text NOT NULL CHECK (status IN ('simulated','sent','failed')),
  created_at  timestamptz NOT NULL DEFAULT now()
);
