import type { FactItem, Rewind, Source, SourceFacts } from './types'
export type Highlight = FactItem & { source: Source }
export const sourceNames: Record<Source, string> = { github: 'GitHub', substack: 'Substack', youtube: 'YouTube' }
export const MAX_FAVORITES = 9
export function selectableItems(source: SourceFacts): FactItem[] { return source.catalog ?? source.items }
export function allHighlights(rewind: Rewind): Highlight[] {
  return rewind.factSheet.sources.filter(s => s.status === 'ok').flatMap(s => selectableItems(s).map(item => ({ ...item, source: s.source })))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
}
export function defaultFavorites(rewind: Rewind): string[] {
  return rewind.factSheet.sources.filter(s => s.status === 'ok').flatMap(s => {
    const items = [...s.items].sort((a, b) => a.date.localeCompare(b.date))
    return [...new Set([items[0]?.id, items[Math.floor(items.length / 2)]?.id, items.at(-1)?.id].filter((id): id is string => !!id))]
  }).slice(0, MAX_FAVORITES)
}
export function readFavorites(rewind: Rewind, search: string): string[] {
  const params = new URLSearchParams(search)
  if (!params.has('pick')) return defaultFavorites(rewind)
  const known = new Set(allHighlights(rewind).map(item => item.id))
  return [...new Set(params.getAll('pick').filter(id => known.has(id)))].slice(0, MAX_FAVORITES)
}
export function journeyLink(origin: string, slug: string, selected: string[]): string {
  const url = new URL(`/r/${slug}`, origin)
  for (const id of selected.slice(0, MAX_FAVORITES)) url.searchParams.append('pick', id)
  if (!selected.length) url.searchParams.set('pick', '')
  return `${url.href}#journey`
}
export function videoId(item: FactItem): string | null {
  try { const url = new URL(item.url); const id = url.searchParams.get('v'); return url.protocol === 'https:' && ['www.youtube.com', 'youtube.com'].includes(url.hostname) && url.pathname === '/watch' && id && /^[\w-]{11}$/.test(id) ? id : null } catch { return null }
}
export function journeyMonths(rewind: Rewind) {
  const end = rewind.factSheet.sources.map(s => s.coverage.periodEnd).filter((s): s is string => !!s).sort().at(-1) ?? rewind.createdAt
  const lastMonth = Number(end.slice(0, 4)) === rewind.year ? Number(end.slice(5, 7)) : 12
  return Array.from({ length: Math.max(1, Math.min(12, lastMonth)) }, (_, i) => {
    const key = `${rewind.year}-${String(i + 1).padStart(2, '0')}`
    const counts = rewind.factSheet.sources.filter(s => s.status === 'ok').flatMap(s => {
      if (!s.monthlyCounts) return []
      const value = s.monthlyCounts[key] ?? 0
      const label = s.monthlyMeasure === 'commits' ? 'commits' : s.source === 'youtube' ? 'videos' : s.source === 'substack' ? 'posts' : 'dated repo entries'
      return value ? [{ source: s.source, value, label }] : []
    })
    const items = allHighlights(rewind).filter(item => item.date.startsWith(key))
    return { key, label: new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' }), counts, items }
  })
}

export function journeyFrames(rewind: Rewind, selected: string[]) {
  const months = journeyMonths(rewind)
  const favorites = allHighlights(rewind).filter(item => selected.includes(item.id))
  return months.flatMap<{ month: typeof months[number]; item?: Highlight }>(month => {
    const items = favorites.filter(item => item.date.startsWith(month.key))
    return items.length ? items.map(item => ({ month, item })) : [{ month }]
  })
}
