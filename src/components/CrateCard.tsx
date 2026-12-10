import { useState } from 'react'
import type { Highlight } from '../lib/journey'
import { shortDate, sourceNames, videoId } from '../lib/journey'
import SourceIcon from './SourceIcon'
import RepoSitePreview from './RepoSitePreview'
import ArticlePreview from './ArticlePreview'

export default function CrateCard({ slug, item, track, onToggle }: { slug: string; item: Highlight; track?: number; onToggle: (id: string, button?: HTMLElement) => void }) {
  const [playing, setPlaying] = useState(false)
  const id = item.source === 'youtube' ? videoId(item) : null
  const on = track !== undefined
  if (item.source === 'substack') return <article className={`crate-card crate-substack${on ? ' on-tape' : ''}`}>
    <ArticlePreview slug={slug} item={item} variant="card"><button className={`tape-button${on ? ' on' : ''}`} aria-pressed={on} aria-label={on ? `Remove from tape: ${item.title} (track ${track})` : `Add to tape: ${item.title}`} onClick={e => onToggle(item.id, e.currentTarget)}>{on ? `✓ Track ${track}` : '+ Tape'}</button></ArticlePreview>
  </article>
  return <article className={`crate-card crate-${item.source}${on ? ' on-tape' : ''}`}>
    {id ? <div className="video-preview">{playing
      ? <iframe title={`YouTube video: ${item.title}`} src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      : <button className="video-poster" onClick={() => setPlaying(true)} aria-label={`Play video: ${item.title}`}><img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true }} /><span className="play-disc" aria-hidden="true">▶</span></button>}</div>
      : item.source === 'github' ? <><div className="repo-band" aria-hidden="true" /><RepoSitePreview slug={slug} item={item} variant="card" /></>
      : <div className="post-stamp" aria-hidden="true"><span>{shortDate(item.date).split(' ')[0]}</span><strong>{shortDate(item.date).split(' ')[1]}</strong></div>}
    <div className="crate-body">
      <p className="crate-meta"><SourceIcon source={item.source} /> {sourceNames[item.source]} · <time dateTime={item.date}>{item.source === 'github' ? `last commit ${shortDate(item.date)}` : shortDate(item.date)}</time></p>
      <h3><a href={item.url} target="_blank" rel="noreferrer">{item.title}<span className="visually-hidden"> (opens {sourceNames[item.source]})</span></a></h3>
      {item.description ? <p className="crate-desc">{item.description}</p> : item.source === 'github' && <p className="crate-desc muted">No description on GitHub.</p>}
      {item.source === 'github' && item.language && <p className="crate-lang">{item.language}</p>}
      <button className={`tape-button${on ? ' on' : ''}`} aria-pressed={on} aria-label={on ? `Remove from tape: ${item.title} (track ${track})` : `Add to tape: ${item.title}`} onClick={e => onToggle(item.id, e.currentTarget)}>{on ? `✓ Track ${track}` : '+ Tape'}</button>
    </div>
  </article>
}
