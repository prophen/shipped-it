-- Immutable share links can coexist for a source as its year-to-date history grows.
-- The generation lease serializes creation; a unique ready fingerprint would
-- prevent replacing an incomplete or stale snapshot with a complete one.
DROP INDEX rewinds_one_ready_per_source;
