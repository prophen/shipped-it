import { COLLECTION_VERSION } from './coverage.ts'
import { getDatabase } from '@netlify/database'
import { createHash, randomBytes } from 'node:crypto'
import type { NarrativeResult } from './narrative.ts'
import type { ArchiveImport, FactSheet, GenerateInput, Rewind, Sources } from '../../src/lib/types.ts'
import { sourceName, UNNAMED } from '../../src/lib/names.ts'
let client: ReturnType<typeof getDatabase> | undefined
export function database() { return client ??= getDatabase() }
export async function closeDatabase() { if (client) { await client.pool.end(); client = undefined } }
export function fingerprint(sources: Sources, year: number, imports: ArchiveImport[] = []): string {
  return createHash('sha256').update(JSON.stringify({ version: COLLECTION_VERSION, imports, year, github: sources.github ?? '', substack: sources.substack ?? '', youtube: sources.youtube ?? '' })).digest('hex')
}
export function tapeName(input: GenerateInput): string { return input.displayName ?? sourceName(input.sources) }
export function hashToken(token: string): string { return createHash('sha256').update(token).digest('hex') }
export async function saveRewind(input: GenerateInput, factSheet: FactSheet, result: NarrativeResult, lease: string) {
  const slug = randomBytes(12).toString('base64url')
  const deleteToken = randomBytes(32).toString('base64url')
  const displayName = tapeName(input)
  const db = database()
  const inserted = await db.sql`INSERT INTO rewinds (slug, year, display_name, sources, source_fingerprint, fact_sheet, narrative, model, status, delete_token_hash)
    SELECT ${slug}, ${factSheet.year}, ${displayName}, ${JSON.stringify(input.sources)}::jsonb,
      ${fingerprint(input.sources, factSheet.year, input.imports)}, ${JSON.stringify(factSheet)}::jsonb, ${JSON.stringify(result.narrative)}::jsonb,
      ${result.model}, ${result.status}, ${hashToken(deleteToken)}
    WHERE EXISTS (SELECT 1 FROM generation_locks WHERE fingerprint = ${fingerprint(input.sources, factSheet.year, input.imports)} AND token = ${lease} AND expires_at > now())
    RETURNING slug`
  if (!inserted.length) throw new Error('Generation lease expired')
  return { slug, deleteToken }
}
// Explicit public projection: tokens, hashes, and internal identifiers never leave this module.
export async function readRewind(slug: string): Promise<Rewind | null> {
  const rows = await database().sql<Rewind>`SELECT slug, year, display_name AS "displayName", sources,
    fact_sheet AS "factSheet", narrative, model, status, created_at AS "createdAt" FROM rewinds WHERE slug = ${slug}`
  const rewind = rows[0]
  // Tapes saved before every source could supply a name.
  if (rewind?.displayName === UNNAMED) rewind.displayName = sourceName(rewind.sources)
  return rewind ?? null
}
export async function readSourceCache(key: string): Promise<FactSheet | null> {
  const rows = await database().sql<{ payload: FactSheet }>`SELECT payload FROM source_cache WHERE fingerprint = ${key} AND expires_at > now()`
  return rows[0]?.payload ?? null
}
export async function writeSourceCache(key: string, facts: FactSheet): Promise<void> {
  const lifetimeSeconds = facts.sources.every(s => s.status === 'ok' && ['complete', 'imported'].includes(s.coverage.completeness ?? '')) ? 86400 : 300
  await database().sql`INSERT INTO source_cache (fingerprint, payload, expires_at)
    VALUES (${key}, ${JSON.stringify(facts)}::jsonb, now() + ${lifetimeSeconds} * interval '1 second')
    ON CONFLICT (fingerprint) DO UPDATE SET payload = EXCLUDED.payload, fetched_at = now(), expires_at = EXCLUDED.expires_at`
}

/** Only a tape with the same name is reused, so a new Display name is never ignored and nobody is handed someone else's label. */
export async function findReusableRewind(key: string, displayName: string): Promise<Rewind | null> {
  const rows = await database().sql<{ slug: string }>`SELECT slug FROM rewinds
    WHERE source_fingerprint = ${key} AND display_name = ${displayName} AND created_at > now() - interval '24 hours'
      AND ((status = 'ready' AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(fact_sheet->'sources') AS s
        WHERE COALESCE(s->'coverage'->>'completeness', 'partial') NOT IN ('complete', 'imported') OR s->>'status' <> 'ok'))
        OR created_at > now() - interval '5 minutes')
    ORDER BY (status = 'ready') DESC, created_at DESC LIMIT 1`
  return rows[0] ? readRewind(rows[0].slug) : null
}
export async function acquireGeneration(key: string): Promise<string | null> {
  const token = randomBytes(24).toString('hex')
  const rows = await database().sql`INSERT INTO generation_locks (fingerprint, token, expires_at)
    VALUES (${key}, ${token}, now() + interval '60 seconds')
    ON CONFLICT (fingerprint) DO UPDATE SET token = EXCLUDED.token, expires_at = EXCLUDED.expires_at
    WHERE generation_locks.expires_at <= now() RETURNING token`
  return rows.length ? token : null
}
export async function releaseGeneration(key: string, token: string): Promise<void> {
  await database().sql`DELETE FROM generation_locks WHERE fingerprint = ${key} AND token = ${token}`
}

// Atomic authorization and deletion: only a token hash is compared or persisted.
export async function deleteRewind(token: string): Promise<boolean> {
  const rows = await database().sql<{ slug: string }>`WITH removed AS (
    DELETE FROM rewinds WHERE delete_token_hash = ${hashToken(token)} RETURNING slug, source_fingerprint
  ), cleared AS (
    DELETE FROM source_cache WHERE fingerprint IN (SELECT source_fingerprint FROM removed)
  ) SELECT slug FROM removed`
  return rows.length > 0
}

/** Rename only the requested rewind, authorized with its creator's token. */
export async function renameRewind(slug: string, token: string, displayName: string): Promise<boolean> {
  const rows = await database().sql`UPDATE rewinds SET display_name = ${displayName}
    WHERE slug = ${slug} AND delete_token_hash = ${hashToken(token)} RETURNING slug`
  return rows.length > 0
}
