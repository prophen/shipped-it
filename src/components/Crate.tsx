import { useState } from 'react'
import type { Rewind, Source } from '../lib/types'
import { allHighlights, sourceNames } from '../lib/journey'
import CrateCard from './CrateCard'
import CoverageNote from './CoverageNote'
import SourceIcon from './SourceIcon'

type Filter = 'suggested' | 'all' | Source
const PAGE = 12
const countWords: Record<Source, string> = { github: 'repos with your commits', substack: 'posts published', youtube: 'videos published' }
const tabWords: Record<Source, string> = { github: 'Repos', substack: 'Posts', youtube: 'Videos' }

export default function Crate({ rewind, tracks, suggested, onToggle }: { rewind: Rewind; tracks: string[]; suggested: string[]; onToggle: (id: string, button?: HTMLElement) => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState(false)
  const everything = allHighlights(rewind).reverse()
  const facts = filter === 'all' || filter === 'suggested' ? null : rewind.factSheet.sources.find(s => s.source === filter) ?? null
  const scoped = filter === 'all' ? everything : filter === 'suggested' ? everything.filter(i => suggested.includes(i.id)) : everything.filter(i => i.source === filter)
  const needle = query.trim().toLowerCase()
  const matching = needle ? scoped.filter(i => `${i.title} ${i.description ?? ''} ${i.language ?? ''}`.toLowerCase().includes(needle)) : scoped
  const shown = expanded || needle ? matching : matching.slice(0, PAGE)
  const choose = (next: Filter) => { setFilter(next); setExpanded(false) }
  const olderGithub = rewind.factSheet.sources.some(s => s.source === 'github' && s.status === 'ok' && !s.catalog && s.coverage.highlightsTruncated)
  return <section className="crate" aria-label="The crate">
    <div className="crate-top"><p>{everything.length} public things from {rewind.year}, newest first.</p></div>
    <div className="crate-tabs" role="group" aria-label="Filter the crate">
      <button aria-pressed={filter === 'suggested'} onClick={() => choose('suggested')}>★ Suggested <em>{suggested.length}</em></button>
      <button aria-pressed={filter === 'all'} onClick={() => choose('all')}>Everything <em>{everything.length}</em></button>
      {rewind.factSheet.sources.map(s => <button key={s.source} aria-pressed={filter === s.source} onClick={() => choose(s.source)}><SourceIcon source={s.source} /> {tabWords[s.source]} <em>{s.status === 'ok' ? everything.filter(i => i.source === s.source).length : '—'}</em></button>)}
    </div>
    <label className="crate-search">Search the crate<input type="search" placeholder="Title, description or language" value={query} onChange={e => setQuery(e.target.value)} /></label>
    {filter === 'suggested' && <p className="fine">Spread across the dates you were active, from each source. Not a ranking: we can’t see what performed best.</p>}
    {facts && (facts.status === 'ok' ? <div className="crate-source">
      <p><strong>{facts.coverage.count.toLocaleString()}</strong> {countWords[facts.source]}{facts.commits ? <> · <strong>{facts.commits.count.toLocaleString()}</strong> default-branch commits{facts.commits.truncated ? ' (partial count)' : ''}</> : null}</p>
      <p className="fine">{facts.coverage.completeness === 'complete' ? 'Complete within the stated public scope and period.' : facts.coverage.completeness === 'imported' ? 'From your supplied archive. Completeness is not independently verified.' : 'Observed so far. Collection is incomplete.'}{facts.source === 'github' ? ' Repo dates are the latest collected commit, not launch dates.' : ''}</p>
      <CoverageNote facts={facts} />
    </div> : <p className="crate-source" role="note">We couldn’t read {sourceNames[facts.source]}, so nothing from it is counted.</p>)}
    {olderGithub && (filter === 'all' || filter === 'github') && <p className="fine">This older snapshot saved only some repos. Generate a new rewind to choose from all of them.</p>}
    {needle && <p className="fine" role="status">{matching.length} matching {matching.length === 1 ? 'item' : 'items'}</p>}
    <div className="crate-grid">{shown.map(item => <CrateCard key={item.id} slug={rewind.slug} item={item} track={tracks.indexOf(item.id) + 1 || undefined} onToggle={onToggle} />)}</div>
    {!matching.length && (facts?.status !== 'error') && <p>{needle ? 'Nothing in the crate matches that search.' : 'Nothing public from this source in the covered period.'}</p>}
    {!needle && matching.length > PAGE && <button className="secondary" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : `Show all ${matching.length}`}</button>}
  </section>
}
