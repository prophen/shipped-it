import { createHash } from 'node:crypto'
import { z } from 'zod'
import type { ArchiveImport, SourceFacts, Sources } from '../../src/lib/types.ts'
import { collected, inPeriod } from './coverage.ts'
import { title } from './sources/feed.ts'
export const importSchema = z.object({
  source: z.enum(['github', 'substack', 'youtube']), publicOnly: z.literal(true),
  items: z.array(z.object({ title: z.string().trim().min(1).max(300), date: z.string().max(40).refine(v => /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(v) && Number.isFinite(Date.parse(v))), url: z.string().url().max(500) }).strict()).max(5000),
}).strict()
export function validateImport(archive: ArchiveImport, sources: Sources): ArchiveImport {
  const profile = sources[archive.source]
  if (!profile) throw new Error('Add the matching public profile for each imported archive.')
  const seen = new Map<string, ArchiveImport['items'][number]>()
  for (const item of archive.items) {
    const url = new URL(item.url)
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash) throw new Error('Archive items must use public HTTPS links.')
    if (archive.source === 'substack' && (url.origin !== profile || !/^\/p\/[^/]+$/.test(url.pathname) || url.search)) throw new Error('Substack archive links must belong to the supplied publication.')
    if (archive.source === 'github' && (url.hostname !== 'github.com' || !new RegExp(`^/${profile}/[\\w.-]+$`, 'i').test(url.pathname) || url.search)) throw new Error('GitHub archive links must be repos owned by the supplied username.')
    if (archive.source === 'youtube') {
      const id = url.searchParams.get('v')
      if (!['youtube.com', 'www.youtube.com'].includes(url.hostname) || url.pathname !== '/watch' || !id || !/^[\w-]{11}$/.test(id) || [...url.searchParams].length !== 1) throw new Error('YouTube archive links must be public watch URLs.')
      url.hostname = 'www.youtube.com'
    }
    const normalized = { title: title(item.title), date: new Date(item.date).toISOString(), url: url.href }
    const previous = seen.get(url.href)
    if (previous && JSON.stringify(previous) !== JSON.stringify(normalized)) throw new Error('Conflicting duplicate archive links. Keep one title/date per item.')
    seen.set(url.href, normalized)
  }
  return { ...archive, items: [...seen.values()].sort((a, b) => a.url.localeCompare(b.url)) }
}
export function importFacts(archive: ArchiveImport): SourceFacts {
  const items = archive.items.flatMap(item => {
    const date = inPeriod(item.date)
    return date ? [{ ...item, date, id: `${archive.source}:import:${createHash('sha256').update(item.url).digest('hex').slice(0, 16)}` }] : []
  })
  const result = collected(archive.source, items, false, 'public metadata supplied by the user for the requested period', 'user-import')
  result.coverage.completeness = 'imported'
  result.coverage.note = 'Counts cover all unique in-period items in your supplied archive. The app has not independently verified that the archive is complete or that each item belongs to this profile. Up to 20 highlights are shown.'
  return result
}
