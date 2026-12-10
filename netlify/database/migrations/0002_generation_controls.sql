-- A per-source lease prevents concurrent fetch/model calls across function instances.
CREATE TABLE generation_locks (
  fingerprint text PRIMARY KEY,
  token text NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX generation_locks_expiry_idx ON generation_locks (expires_at);
CREATE UNIQUE INDEX rewinds_one_ready_per_source ON rewinds (source_fingerprint) WHERE status = 'ready';

-- Rolling limits. No raw IP is stored; the secret HMAC key never leaves the server.
CREATE TABLE rate_limit_secret (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  secret text NOT NULL
);
CREATE TABLE generation_rate_limits (
  ip_hash text PRIMARY KEY,
  attempts timestamptz[] NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX generation_rate_limits_expiry_idx ON generation_rate_limits (expires_at);
