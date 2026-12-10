import { createHash } from 'node:crypto'
import { database } from './db.ts'
export function previewKey(value: string) { return createHash('sha256').update(value).digest('hex') }
export async function readPreviewCache<T>(key: string): Promise<T | null> {
  await database().sql`DELETE FROM site_preview_cache WHERE expires_at < now()`
  const rows = await database().sql<{ payload: T }>`SELECT payload FROM site_preview_cache WHERE key = ${key} AND expires_at > now()`
  return rows[0]?.payload ?? null
}
export async function savePreviewCache(key: string, payload: unknown, ttl = 86400) {
  await database().sql`INSERT INTO site_preview_cache (key,payload,expires_at) VALUES (${key},${JSON.stringify(payload)}::jsonb,now()+${ttl}*interval '1 second') ON CONFLICT(key) DO UPDATE SET payload=EXCLUDED.payload,expires_at=EXCLUDED.expires_at`
}
export async function allowScreenshot(): Promise<boolean> {
  // No paid account: cap new screenshot requests below the provider's free allowance.
  const month = new Date().toISOString().slice(0, 7)
  const rows = await database().sql`INSERT INTO site_preview_usage(month,screenshots) VALUES(${month},1) ON CONFLICT(month) DO UPDATE SET screenshots=site_preview_usage.screenshots+1 WHERE site_preview_usage.screenshots < 900 RETURNING month`
  return rows.length > 0
}
