import type { Highlight } from '../lib/journey'
import { MAX_FAVORITES, sourceNames } from '../lib/journey'
export default function SelectedFavorites({ items, onToggle }: { items: Highlight[]; onToggle: (id: string) => void }) {
  return <section className="selected-favorites" aria-label="All selected favorites">
    <div className="selection-heading"><h2>All selected favorites</h2><span>{items.length} of {MAX_FAVORITES} across all sources</span></div>
    <p className="fine">Your reel starts with suggested picks. Keep the ones you like, or remove any below to make room for another.</p>
    <div className="selection-counts">{(['github', 'substack', 'youtube'] as const).map(source => <span key={source}>{sourceNames[source]} <strong>{items.filter(item => item.source === source).length}</strong></span>)}</div>
    {items.length ? <ul className="selection-list">{items.map(item => <li key={item.id}><div><span>{sourceNames[item.source]}</span><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></div><button className="selection-remove" onClick={() => onToggle(item.id)} aria-label={`Remove from reel: ${item.title}`}>Remove</button></li>)}</ul> : <p>No favorites selected. Choose items on the source screens to build your reel.</p>}
  </section>
}
