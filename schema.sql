CREATE TABLE IF NOT EXISTS divya_players (
  key_hash char(64) PRIMARY KEY,
  progress jsonb NOT NULL CHECK (jsonb_typeof(progress)='object'),
  best_ms bigint CHECK (best_ms > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS divya_updated_idx ON divya_players(updated_at);
