import type { FactSheet, Narrative } from '../../src/lib/types.ts'
export function coverageHeading(facts: FactSheet): string {
  if (facts.sources.some(s => s.status === 'error' || !s.coverage.completeness || s.coverage.completeness === 'partial')) return `Your partial ${facts.year} recap.`
  if (facts.sources.some(s => s.coverage.completeness === 'imported')) return `Your ${facts.year}, from supplied archives.`
  return `Your ${facts.year}${new Date().getUTCFullYear() <= facts.year ? ' so far' : ''}, in public.`
}
export function fallback(facts: FactSheet): Narrative {
  const names = { github: 'Active public repos', substack: 'Public posts', youtube: 'Public videos' }
  const labels = Object.fromEntries(facts.sources.map(s => [s.source,
    `${names[s.source]}${s.coverage.completeness === 'complete' ? ' in covered period' : s.coverage.completeness === 'imported' ? ' in supplied archive' : ' observed (partial)'}`]))
  const stats = facts.sources.filter(s => s.status === 'ok').map(s => ({ label: labels[s.source], value: s.coverage.count, sourceIds: [s.source] }))
  const github = facts.sources.find(s => s.source === 'github' && s.status === 'ok')
  if (github?.commits && (github.commits.reposChecked || github.commits.count)) stats.push({ label: github.commits.truncated ? 'Commits observed (partial)' : 'Default-branch commits in covered scope', value: github.commits.count, sourceIds: ['github'] })
  return {
    headline: coverageHeading(facts), stats,
    screens: facts.sources.map(s => ({ source: s.source, line: s.status === 'ok' ? `${s.coverage.count} ${labels[s.source].toLowerCase()}. ${s.coverage.note}` : s.coverage.note })),
    cardLine: facts.sources.every(s => s.coverage.completeness === 'complete') ? 'A recap of the covered public sources and period.' : 'A partial or user-supplied record, not a verified annual total.',
    sourceIds: facts.sources.filter(s => s.status === 'ok').map(s => s.source),
  }
}
