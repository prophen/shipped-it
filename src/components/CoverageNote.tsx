import type { SourceFacts } from '../lib/types'
export default function CoverageNote({ facts }: { facts: SourceFacts }) {
  const c = facts.coverage
  const label = facts.status !== 'ok' ? 'Source unavailable' : c.completeness === 'complete' ? 'Complete within stated scope' : c.completeness === 'imported' ? 'User-supplied archive' : 'Partial collection'
  return <details className="coverage-note"><summary>{label} <span aria-hidden="true">↗</span></summary>
    {c.periodStart && <p>Covered period: {c.periodStart.slice(0, 10)} — {c.periodEnd?.slice(0, 10)}</p>}
    <p>{c.note}</p>
    {c.oldest && <p>Observed item dates: {c.oldest.slice(0, 10)} — {c.newest?.slice(0, 10)}</p>}
    {c.highlightsTruncated && <p>These highlights are a selection; the count includes every collected item.</p>}
    {facts.commits && <p>Commit histories read: {facts.commits.reposChecked}. Incomplete histories: {facts.commits.reposFailed}.</p>}
  </details>
}
