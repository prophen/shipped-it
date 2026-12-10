CREATE TABLE site_preview_cache (
  key text PRIMARY KEY,
  payload jsonb NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE TABLE site_preview_usage (
  month text PRIMARY KEY,
  screenshots integer NOT NULL DEFAULT 0
);
