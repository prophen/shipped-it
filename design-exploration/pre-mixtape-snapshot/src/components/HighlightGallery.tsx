import { useState } from 'react'
import type { SourceFacts } from '../lib/types'
import { MAX_FAVORITES, selectableItems } from '../lib/journey'
import HighlightCard from './HighlightCard'
export default function HighlightGallery({ facts, selected, onToggle }: { facts: SourceFacts; selected: string[]; onToggle: (id: string) => void }) {
  const [expanded, setExpanded] = useState(false)
  const [query, setQuery] = useState('')
  const items = [...selectableItems(facts)].sort((a, b) => b.date.localeCompare(a.date))
  const matching = items.filter(item => `${item.title} ${item.description ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  const fullRepos = facts.source === 'github' && !!facts.catalog
  return <section className="highlight-gallery" aria-label="Choose your highlights"><div className="gallery-heading"><p>Put your favorites in the spotlight.</p><span>{items.filter(item => selected.includes(item.id)).length} here · {selected.length}/{MAX_FAVORITES} total</span></div>
    <p className="fine">Choose up to nine across your sources. Starting picks span the saved dates; they aren’t ranked by popularity. {fullRepos ? `All ${items.length} collected repos are available below.` : facts.coverage.highlightsTruncated ? facts.source === 'github' ? 'This older snapshot contains only saved highlights. Generate a new rewind to collect the full repo picker.' : 'This is a selection from your history, not every item.' : ''}</p>
    {facts.source === 'github' && <label>Search GitHub repos<input type="search" placeholder="Search by repo name or description" value={query} onChange={event => setQuery(event.target.value)} /></label>}
    {query && <p className="fine">{matching.length} matching repos</p>}
    <div className="highlight-grid">{(expanded || query.trim() ? matching : matching.slice(0, 6)).map(item => <HighlightCard key={item.id} item={{ ...item, source: facts.source }} selected={selected.includes(item.id)} disabled={selected.length >= MAX_FAVORITES} onToggle={onToggle} />)}</div>
    {items.length > 6 && !query.trim() && <button className="secondary" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer highlights' : `Browse all ${items.length} ${fullRepos ? 'repos' : 'saved highlights'}`}</button>}
    {!matching.length && <p>No repos match that search.</p>}
    {selected.length >= MAX_FAVORITES && <p className="fine">Nine selected. Remove one to make room for another.</p>}
  </section>
}
