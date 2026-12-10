import { createHmac, randomBytes } from 'node:crypto'
import { isIP } from 'node:net'
import { database } from './db.ts'

export async function consumeGenerationLimit(ip: string): Promise<boolean> {
  if (!isIP(ip)) throw new Error('Trusted client IP unavailable')
  const db = database()
  // Expired activity hashes are deleted on the next generation request. No logs.
  await db.sql`DELETE FROM generation_rate_limits WHERE expires_at <= now()`
  await db.sql`DELETE FROM generation_locks WHERE expires_at <= now()`
  await db.sql`DELETE FROM source_cache WHERE expires_at <= now()`
  await db.sql`INSERT INTO rate_limit_secret (singleton, secret) VALUES (true, ${randomBytes(32).toString('hex')}) ON CONFLICT DO NOTHING`
  const [config] = await db.sql<{ secret: string }>`SELECT secret FROM rate_limit_secret WHERE singleton = true`
  const hash = createHmac('sha256', config.secret).update(ip).digest('hex')
  // ON CONFLICT locks this IP's row. Both rolling windows are checked and
  // consumed atomically, including concurrent requests on different instances.
  const rows = await db.sql`INSERT INTO generation_rate_limits (ip_hash, attempts, expires_at)
    VALUES (${hash}, ARRAY[now()], now() + interval '24 hours')
    ON CONFLICT (ip_hash) DO UPDATE SET
      attempts = ARRAY(SELECT t FROM unnest(generation_rate_limits.attempts) AS t WHERE t > now() - interval '24 hours') || now(),
      expires_at = now() + interval '24 hours'
    WHERE (SELECT count(*) FROM unnest(generation_rate_limits.attempts) AS t WHERE t > now() - interval '1 hour') < 3
      AND (SELECT count(*) FROM unnest(generation_rate_limits.attempts) AS t WHERE t > now() - interval '24 hours') < 8
    RETURNING ip_hash`
  return rows.length === 1
}
