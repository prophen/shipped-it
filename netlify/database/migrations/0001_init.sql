CREATE TABLE rewinds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  year integer NOT NULL DEFAULT 2026,
  display_name text,
  sources jsonb NOT NULL,
  source_fingerprint text NOT NULL,
  fact_sheet jsonb NOT NULL,
  narrative jsonb NOT NULL,
  model text,
  status text NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'fallback')),
  delete_token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rewinds_fingerprint_idx ON rewinds (source_fingerprint);
CREATE TABLE source_cache (
  fingerprint text PRIMARY KEY,
  payload jsonb NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
