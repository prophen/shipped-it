import { YEAR } from '../../src/lib/types.ts'
import type { FactItem, SourceFacts } from '../../src/lib/types.ts'
export const COLLECTION_VERSION = 5
export const PERIOD_START = `${YEAR}-01-01T00:00:00.000Z`
export function periodEnd(): string { return new Date(Math.min(Date.now(), Date.UTC(YEAR + 1, 0, 1) - 1)).toISOString() }
export function inPeriod(value: string): string | null {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  const iso = date.toISOString()
  return iso >= PERIOD_START && iso <= periodEnd() ? iso : null
}
export function collected(source: SourceFacts['source'], all: FactItem[], complete: boolean, scope: string, method: string, reason?: string): SourceFacts {
  const items = [...new Map(all.map(i => [i.id, i])).values()].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
  const dates = items.map(i => i.date).sort()
  const monthlyCounts: Record<string, number> = {}
  for (const item of items) monthlyCounts[item.date.slice(0, 7)] = (monthlyCounts[item.date.slice(0, 7)] ?? 0) + 1
  const highlights = items.length <= 20 ? items : Array.from({ length: 20 }, (_, i) => items[Math.round(i * (items.length - 1) / 19)])
  return { source, status: 'ok', items: highlights, ...(source === 'github' ? { catalog: [...items] } : {}), monthlyCounts, monthlyMeasure: 'items', coverage: {
    count: items.length, oldest: dates[0] ?? null, newest: dates.at(-1) ?? null, truncated: !complete,
    completeness: complete ? 'complete' : 'partial', scope, method,
    periodStart: PERIOD_START, periodEnd: periodEnd(), highlightsTruncated: items.length > 20,
    note: `${complete ? 'Collection complete for' : 'Partial collection of'} ${scope}. ${reason ?? ''} Counts include every collected item; up to 20 highlights spread across the collected period are saved.`.trim(),
  } }
}
