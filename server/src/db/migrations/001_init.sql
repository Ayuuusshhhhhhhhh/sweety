CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          TEXT        NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  email         TEXT        NOT NULL,
  password_hash TEXT        NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT users_email_key UNIQUE (email),
  CONSTRAINT users_email_lowercase CHECK (email = lower(btrim(email)))
);

CREATE TABLE readings (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER     NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  reading_date  DATE        NOT NULL,
  time_slot     TEXT        NOT NULL,
  glucose_value INTEGER     NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT readings_time_slot_check
    CHECK (time_slot IN ('morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner')),
  CONSTRAINT readings_glucose_value_check
    CHECK (glucose_value BETWEEN 40 AND 600),
  -- One reading per slot per day. With only four allowed slots this also caps
  -- each user at four readings per day, even under concurrent inserts.
  -- The underlying index (user_id, reading_date, time_slot) also serves
  -- per-user date-range lookups and report aggregates.
  CONSTRAINT readings_user_date_slot_key UNIQUE (user_id, reading_date, time_slot)
);
