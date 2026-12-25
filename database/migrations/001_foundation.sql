-- Extensions, geography reference data, identity and access control.
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;

-- ---------- Countries, cities, service areas ----------
CREATE TABLE countries (
  code               char(2) PRIMARY KEY,
  name               text NOT NULL,
  currency           char(3) NOT NULL,
  currency_exponent  smallint NOT NULL DEFAULT 2 CHECK (currency_exponent BETWEEN 0 AND 3),
  phone_prefix       text NOT NULL,
  phone_pattern      text NOT NULL,              -- regex for the full E.164 number
  default_locale     text NOT NULL,
  locales            text[] NOT NULL,
  payment_gateways   text[] NOT NULL DEFAULT '{}',
  emergency_number   text NOT NULL,
  max_surge          numeric(4,2) NOT NULL DEFAULT 2.00 CHECK (max_surge >= 1),
  max_commission_bps integer NOT NULL DEFAULT 2000 CHECK (max_commission_bps BETWEEN 0 AND 10000),
  is_active          boolean NOT NULL DEFAULT false
);

CREATE TABLE cities (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code char(2) NOT NULL REFERENCES countries(code),
  slug         text NOT NULL UNIQUE,
  name         text NOT NULL,
  timezone     text NOT NULL,
  center       geography(Point,4326) NOT NULL,
  is_active    boolean NOT NULL DEFAULT false
);

CREATE TABLE service_areas (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id   uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  name      text NOT NULL,
  boundary  geography(Polygon,4326) NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);
CREATE INDEX service_areas_boundary_gix ON service_areas USING gist (boundary);

-- Local gazetteer. Backs address search in demo mode, without a maps key.
CREATE TABLE places (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id  uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  name     text NOT NULL,
  address  text NOT NULL,
  location geography(Point,4326) NOT NULL
);
CREATE INDEX places_location_gix ON places USING gist (location);

-- ---------- Vehicle categories and where they are lawful ----------
CREATE TABLE vehicle_categories (
  code        text PRIMARY KEY,
  name        text NOT NULL,
  service     text NOT NULL CHECK (service IN ('ride','parcel','intercity')),
  seats       smallint NOT NULL CHECK (seats >= 0),
  avg_kmph    smallint NOT NULL CHECK (avg_kmph > 0),
  is_electric boolean NOT NULL DEFAULT false,
  sort_order  smallint NOT NULL DEFAULT 0
);

-- A category can be booked in a city only when an administrator has enabled it here.
CREATE TABLE city_categories (
  city_id       uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE,
  category_code text NOT NULL REFERENCES vehicle_categories(code),
  is_enabled    boolean NOT NULL DEFAULT false,
  legal_note    text NOT NULL DEFAULT '',
  updated_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (city_id, category_code)
);
CREATE TRIGGER city_categories_touch BEFORE UPDATE ON city_categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- Users ----------
CREATE TYPE user_status AS ENUM ('active','suspended','deleted');

CREATE TABLE users (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone        text UNIQUE CHECK (phone ~ '^\+[1-9][0-9]{6,14}$'),
  email        citext UNIQUE,
  full_name    text NOT NULL DEFAULT '',
  avatar_url   text,
  country_code char(2) NOT NULL REFERENCES countries(code),
  locale       text NOT NULL DEFAULT 'en',
  status       user_status NOT NULL DEFAULT 'active',
  is_demo      boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz,
  CHECK (status = 'deleted' OR phone IS NOT NULL OR email IS NOT NULL)
);
CREATE INDEX users_created_idx ON users (created_at DESC);
CREATE TRIGGER users_touch BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE auth_identities (           -- Google and Apple sign-in links
  provider   text NOT NULL CHECK (provider IN ('google','apple')),
  subject    text NOT NULL,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, subject)
);

CREATE TABLE otp_challenges (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  destination text NOT NULL,             -- E.164 phone or email
  code_hash   text NOT NULL,
  attempts    smallint NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX otp_destination_idx ON otp_challenges (destination, created_at DESC);

-- Refresh tokens rotate. Reuse of a rotated token revokes its whole family.
CREATE TABLE refresh_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id   uuid NOT NULL,
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  audience    text NOT NULL CHECK (audience IN ('passenger','driver','admin')),
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  rotated_at  timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);

-- ---------- Administrators ----------
CREATE TABLE roles (
  code text PRIMARY KEY,
  name text NOT NULL
);
CREATE TABLE permissions (
  code        text PRIMARY KEY,
  description text NOT NULL
);
CREATE TABLE role_permissions (
  role_code       text NOT NULL REFERENCES roles(code) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);
CREATE TABLE admins (
  user_id        uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  role_code      text NOT NULL REFERENCES roles(code),
  password_hash  text NOT NULL,
  totp_secret    text NOT NULL,          -- AES-256-GCM ciphertext
  last_totp_step bigint NOT NULL DEFAULT 0,  -- blocks replay of a used code
  failed_logins  smallint NOT NULL DEFAULT 0,
  locked_until   timestamptz
);

CREATE TABLE audit_logs (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id    uuid REFERENCES users(id),
  action      text NOT NULL,
  entity_type text NOT NULL,
  entity_id   text NOT NULL,
  details     jsonb NOT NULL DEFAULT '{}',
  ip          inet,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id);
CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION '% is append-only', TG_TABLE_NAME; END $$;
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION forbid_change();
