ALTER TABLE appointments ADD COLUMN IF NOT EXISTS manage_token TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
CREATE UNIQUE INDEX IF NOT EXISTS appointments_manage_token_idx ON appointments (manage_token);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS cancelled_by TEXT CHECK (cancelled_by IN ('admin','customer'));
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS previous_starts_at TIMESTAMPTZ;
