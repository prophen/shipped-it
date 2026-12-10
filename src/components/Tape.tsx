import { useEffect, useState } from 'react'
import type { Highlight, SelectionOrigin } from '../lib/journey'
import { MAX_FAVORITES, sourceNames } from '../lib/journey'
import SourceIcon from './SourceIcon'
import Cassette from './Cassette'
import type { Personal } from '../lib/personal'

const originNote: Record<SelectionOrigin, string> = {
  suggested: 'Starting tape: suggested tracks spread across your dates. Not a ranking.',
  link: 'These tracks came from the link you opened. Change them to make your own cut.',
  edited: 'Edited here. Copy the link on the Play step to share these tracks.',
}

export default function Tape({ name, year, personal, tracks, origin, isSuggested, onToggle, onSuggested, onClear, onPlay }: {
  name: string; year: number; personal: Personal; tracks: Highlight[]; origin: SelectionOrigin; isSuggested: boolean
  onToggle: (id: string) => void; onSuggested: () => void; onClear: () => void; onPlay?: () => void
}) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close)
  }, [open])
  const count = (source: Highlight['source']) => tracks.filter(t => t.source === source).length
  const ticks = <span className="tape-ticks" aria-hidden="true">{Array.from({ length: MAX_FAVORITES }, (_, i) => <i key={i} className={i < tracks.length ? 'f' : ''} />)}</span>
  return <section className={`tape-dock${open ? ' open' : ''}`} aria-labelledby="tape-heading">
    <button className="tape-mini" aria-expanded={open} aria-controls="tape-panel" onClick={() => setOpen(!open)}>
      <span className="reel" aria-hidden="true" /><strong>{tracks.length}/{MAX_FAVORITES}</strong>{ticks}<span>{open ? 'Close tape ▾' : 'Open tape ▴'}</span>
    </button>
    <div className="tape-panel" id="tape-panel">
      <div className="tape-head"><h2 id="tape-heading">Your tape</h2><span>{tracks.length} of {MAX_FAVORITES} tracks</span></div>
      <Cassette name={name} year={year} progress={tracks.length / MAX_FAVORITES} look={personal} title={personal.title} />
      <p className="tape-origin">{originNote[origin]}</p>
      <ol className="tracklist">{Array.from({ length: MAX_FAVORITES }, (_, i) => {
        const t = tracks[i]
        return t ? <li key={t.id} data-track={t.id}><span className="n">{String(i + 1).padStart(2, '0')}</span><SourceIcon source={t.source} /><span className="t"><span className="visually-hidden">{sourceNames[t.source]}: </span>{t.title}</span><button className="track-remove" aria-label={`Remove track ${i + 1}: ${t.title}`} onClick={() => onToggle(t.id)}>×</button></li>
          : <li key={`empty-${i}`} className="empty"><span className="n">{String(i + 1).padStart(2, '0')}</span><span className="t">empty</span></li>
      })}</ol>
      <p className="tape-mix">{count('github')} repos · {count('substack')} posts · {count('youtube')} videos · tracks play in date order</p>
      {tracks.length >= MAX_FAVORITES && <p className="tape-full">The tape is full. Remove a track to add another.</p>}
      <div className="tape-actions">
        {onPlay && <button onClick={() => { setOpen(false); onPlay() }}>▶ Play the tape</button>}
        {!isSuggested && <button className="secondary small" onClick={onSuggested}>Use suggested</button>}
        {tracks.length > 0 && <button className="secondary small" onClick={onClear}>Clear</button>}
      </div>
    </div>
  </section>
}
