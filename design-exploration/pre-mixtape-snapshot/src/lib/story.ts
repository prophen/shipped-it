import type { Rewind, SourceFacts } from './types'
export type Story = { kind: 'intro' | 'coverage' | 'card'; title: string } | { kind: 'source'; title: string; facts: SourceFacts }
export const sourceTitles = { github: 'What you shipped.', substack: 'What you wrote.', youtube: 'What you showed.' }
export function storyScreens(rewind: Rewind): Story[] {
  const stories: Story[] = [{ kind: 'intro', title: 'Your year, in public.' }]
  for (const facts of rewind.factSheet.sources) stories.push({ kind: 'source', title: sourceTitles[facts.source], facts })
  if (stories.length < 3) stories.push({ kind: 'coverage', title: 'The whole picture matters.' })
  return [...stories, { kind: 'card', title: 'You made this year happen.' }]
}
export function coverageLabel(rewind: Rewind): string {
  const sources = rewind.factSheet.sources
  if (sources.some(s => s.status !== 'ok' || !s.coverage.completeness || s.coverage.completeness === 'partial')) return 'Partial public recap · some history could not be verified'
  if (sources.some(s => s.coverage.completeness === 'imported')) return 'Includes user-supplied archives · completeness not independently verified'
  const end = sources.map(s => s.coverage.periodEnd ?? '').sort()[0]
  return `Public sources · covered through ${end ? end.slice(0, 10) : rewind.year} · stated scopes only`
}
export function cardStats(rewind: Rewind) {
  const names = { github: 'Active public repos', substack: 'Public posts', youtube: 'Public videos' }
  const stats = rewind.factSheet.sources.filter(s => s.status === 'ok').map(s => ({ label: names[s.source], value: s.coverage.count }))
  const gh = rewind.factSheet.sources.find(s => s.source === 'github')
  if (gh?.commits && (gh.commits.count || gh.commits.reposChecked)) stats.push({ label: 'Default-branch commits', value: gh.commits.count })
  return stats.slice(0, 4)
}
export function cardHeadline(rewind: Rewind) {
  return rewind.narrative.headline.length <= 150 ? rewind.narrative.headline : `${rewind.narrative.headline.slice(0, 147)}…`
}
