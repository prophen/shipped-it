import { useState } from 'react'
import type { Highlight } from '../lib/journey'
import { sourceNames, videoId } from '../lib/journey'
export default function HighlightCard({ item, selected, onToggle, disabled = false, compact = false }: { item: Highlight; selected?: boolean; onToggle?: (id: string) => void; disabled?: boolean; compact?: boolean }) {
  const [playing, setPlaying] = useState(false)
  const id = item.source === 'youtube' ? videoId(item) : null
  return <article className={`highlight-card highlight-${item.source}${compact ? ' compact' : ''}`}>
    {id ? <div className="video-preview">{playing ? <iframe title={`YouTube video: ${item.title}`} src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <button className="video-poster" onClick={() => setPlaying(true)} aria-label={`Play video: ${item.title}`}><img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true }} /><span className="play-disc" aria-hidden="true">▶</span><span className="poster-tag">Watch here</span></button>}</div> : <div className="content-art" aria-hidden="true"><span>{item.source === 'github' ? '{ / }' : 'Aa'}</span><small>{item.source === 'github' ? item.language || 'Made in code' : 'Ideas, put into words'}</small></div>}
    <div className="highlight-body"><div className="highlight-meta"><span>{sourceNames[item.source]}</span><time dateTime={item.date}>{new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}</time></div>
      <h2><a href={item.url} target="_blank" rel="noreferrer">{item.title} <span aria-hidden="true">↗</span></a></h2>
      {item.description && <p className="highlight-description">{item.description}</p>}
      <div className="highlight-bottom"><a href={item.url} target="_blank" rel="noreferrer">{item.source === 'youtube' ? 'Open on YouTube' : item.source === 'github' ? 'Explore project' : 'Read article'} ↗</a>
        {onToggle && <button className="favorite-button" aria-label={`${selected ? 'Remove' : 'Add'} favorite: ${item.title}`} aria-pressed={selected} disabled={disabled && !selected} onClick={() => onToggle(item.id)}>{selected ? '★ Selected' : '☆ Select'}</button>}
      </div>
      {item.source === 'github' && <p className="item-date-note">Date is the latest collected commit, not the project’s launch.</p>}
    </div>
  </article>
}
