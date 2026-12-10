import type { Rewind, Source, SourceFacts } from './types'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "Dec 9, 2026" from an ISO date, without depending on the runtime's locale data. */
export function plainDate(iso: string, withYear = true): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${MONTHS[m - 1]} ${d}${withYear ? `, ${y}` : ''}`
}
function isPartial(rewind: Rewind) {
  return rewind.factSheet.sources.some(s => s.status !== 'ok' || !s.coverage.completeness || s.coverage.completeness === 'partial')
}
function isImported(rewind: Rewind) {
  return rewind.factSheet.sources.some(s => s.coverage.completeness === 'imported')
}
/** True when some requested public history is missing, so short formats can say so. */
export const isLimited = isPartial
/** The conservative end of coverage: the earliest source end date. */
function coveredThrough(rewind: Rewind): string | null {
  return rewind.factSheet.sources.map(s => s.coverage.periodEnd ?? '').sort()[0] || null
}
/** Short honesty note without dates, for places that already show the period. */
export function coverageQualifier(rewind: Rewind): string {
  if (isPartial(rewind)) return 'Partial recap: some public history could not be verified.'
  if (isImported(rewind)) return 'Includes user-supplied archives; completeness not independently verified.'
  return 'Public sources only. Counts stay within each source’s stated scope.'
}
export function coverageLabel(rewind: Rewind): string {
  if (isPartial(rewind) || isImported(rewind)) return coverageQualifier(rewind)
  const end = coveredThrough(rewind)
  return `Public sources only, counted through ${end ? plainDate(end) : rewind.year}, within each source’s stated scope.`
}
/** "Jan 1 – Dec 9, 2026" across the sources that were read, or null for snapshots without periods. */
export function coveragePeriod(rewind: Rewind): string | null {
  const read = rewind.factSheet.sources.filter(s => s.status === 'ok')
  const start = read.map(s => s.coverage.periodStart ?? '').filter(Boolean).sort()[0]
  const end = read.map(s => s.coverage.periodEnd ?? '').filter(Boolean).sort()[0]
  if (!start || !end) return null
  return `${plainDate(start, start.slice(0, 4) !== end.slice(0, 4))} – ${plainDate(end)}`
}
export function cardStats(rewind: Rewind): { label: string; value: number; source: Source }[] {
  const names: Record<Source, string> = { github: 'public repos with commits', substack: 'Substack posts', youtube: 'YouTube videos' }
  const stats = rewind.factSheet.sources.filter(s => s.status === 'ok').map(s => ({ label: names[s.source], value: s.coverage.count, source: s.source }))
  const gh = rewind.factSheet.sources.find(s => s.source === 'github')
  if (gh?.commits && (gh.commits.count || gh.commits.reposChecked)) stats.push({ label: 'commits to default branches', value: gh.commits.count, source: 'github' })
  return stats.slice(0, 4)
}
export function cardHeadline(rewind: Rewind) {
  return rewind.narrative.headline.length <= 150 ? rewind.narrative.headline : `${rewind.narrative.headline.slice(0, 147)}…`
}

/** Honest per-source state, mirroring coverageLabel: a missing completeness counts as partial. */
export function sourceState(s: SourceFacts): { label: string; ok: boolean } {
  if (s.status !== 'ok') return { label: 'Unavailable', ok: false }
  if (s.coverage.completeness === 'imported') return { label: 'Imported', ok: true }
  if (s.coverage.completeness === 'complete') return { label: 'Checked', ok: true }
  return { label: 'Partial', ok: false }
}

/** The server draws with the bundled Latin fonts only. Drop emoji and other characters they lack; if that guts the title, say what it is instead. */
export function printableTitle(track: { title: string; source: Source }): string {
  const letters = (value: string) => (value.match(/[\p{L}\p{N}]/gu) ?? []).length
  const clean = track.title.normalize('NFC').replace(/[^\u0020-\u007e\u00a0-\u024f\u1e00-\u1e9f\u2010-\u2014\u2018-\u201e\u2022\u2026\u20ac\u2122]/gu, ' ').replace(/\s+/g, ' ').trim()
  return letters(clean) && letters(clean) >= letters(track.title) * 0.6 ? clean : `A ${{ github: 'GitHub repo', substack: 'Substack post', youtube: 'YouTube video' }[track.source]}`
}
