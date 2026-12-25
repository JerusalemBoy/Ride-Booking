-- Messages sent from the public website, by people who may not have an account.
CREATE TABLE enquiries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference   text NOT NULL UNIQUE,         -- shown once to the sender; with the email address it opens the answer
  kind        text NOT NULL CHECK (kind IN ('question','complaint','grievance','lost_item','business')),
  full_name   text NOT NULL,
  email       text NOT NULL,
  phone       text,
  ride_code   text,                         -- as typed by the sender, not checked
  body        text NOT NULL,
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolution  text NOT NULL DEFAULT '',
  handled_by  uuid REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX enquiries_open_idx ON enquiries (created_at) WHERE status = 'open';
