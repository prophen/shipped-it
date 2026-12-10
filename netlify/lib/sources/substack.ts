import { createHash } from 'node:crypto'
import { z } from 'zod'
import type { FactItem, SourceFacts } from '../../../src/lib/types.ts'
import { fetchJson, fetchText } from './http.ts'
import { list, parseXml, title } from './feed.ts'
import { collected, inPeriod } from '../coverage.ts'
const postSchema = z.object({ canonical_url: z.string(), title: z.string(), post_date: z.string(), subtitle: z.string().nullable().optional() })
const archiveSchema = z.object({ posts: z.array(postSchema), nextCursor: z.string().min(1).nullable() })
function item(publication: string, link: string, name: unknown, rawDate: string): FactItem | null {
  const date = inPeriod(rawDate)
  if (!date) return null
  let url: URL
  try { url = new URL(link) } catch { return null }
  if (url.origin !== publication || url.username || url.password || url.href.length > 500) return null
  return { id: `substack:${createHash('sha256').update(url.href).digest('hex').slice(0, 12)}`, title: title(name), date, url: url.href }
}
export async function substack(publication: string, signal: AbortSignal): Promise<SourceFacts> {
  const items: FactItem[] = []
  const cursors = new Set<string>()
  let cursor: string | undefined, complete = false, started = false, skipped = false
  try {
    for (let page = 0; page < 500 && !signal.aborted; page++) {
      const url = new URL(`${publication}/api/v1/archive`)
      url.search = new URLSearchParams({ sort: 'new', limit: '12', ...(cursor ? { cursor } : {}) }).toString()
      const result = archiveSchema.parse(await fetchJson(url.href, signal))
      started = true
      for (const post of result.posts) {
        const parsed = item(publication, post.canonical_url, post.title, post.post_date)
        if (parsed) items.push({ ...parsed, ...(post.subtitle ? { description: title(post.subtitle) } : {}) })
        else if (!Number.isFinite(Date.parse(post.post_date)) || inPeriod(post.post_date)) skipped = true
      }
      // Exhaust the archive, rather than guessing chronology from pinned posts.
      if (!result.nextCursor) { complete = !skipped; break }
      if (cursors.has(result.nextCursor) || result.posts.length === 0) break
      cursors.add(result.nextCursor); cursor = result.nextCursor
    }
  } catch { /* Preserve every successfully collected page. */ }
  if (!started) {
    const parsed = parseXml(await fetchText(`${publication}/feed`, signal))
    if (!parsed.rss?.channel) throw new Error('Not an RSS feed')
    for (const entry of list<Record<string, unknown>>(parsed.rss.channel.item)) {
      if (typeof entry.link !== 'string' || typeof entry.pubDate !== 'string') continue
      const parsedItem = item(publication, entry.link, entry.title, entry.pubDate)
      if (parsedItem) items.push(parsedItem)
    }
  }
  return collected('substack', items, complete, 'publicly listed Substack posts in the requested period', started ? 'substack-archive' : 'substack-rss',
    complete ? 'The public archive was exhausted. Only public metadata is used; no paywalled body is read.' : 'The full public archive could not be verified. Import your public post metadata to include missing history; RSS alone cannot establish annual totals.')
}
