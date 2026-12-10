import { useEffect, useState } from 'react'
import type { Rewind } from '../lib/types'
import { allHighlights, journeyMonths, journeyFrames, sourceNames, videoId } from '../lib/journey'
export default function Journey({ rewind, selected }: { rewind: Rewind; selected: string[] }) {
  const months = journeyMonths(rewind)
  const favorites = allHighlights(rewind).filter(item => selected.includes(item.id))
  const frames = journeyFrames(rewind, selected)
  const frameMs = Math.min(2500, Math.round(36000 / (frames.length + 1)))
  const [frame, setFrame] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => { setReduced(query.matches); if (query.matches) setPlaying(false) }
    query.addEventListener('change', change); return () => query.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => { if (frame >= frames.length) setPlaying(false); else setFrame(f => f + 1) }, frameMs)
    return () => clearTimeout(timer)
  }, [playing, frame, frames.length, frameMs])
  useEffect(() => {
    const pause = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', pause); return () => document.removeEventListener('visibilitychange', pause)
  }, [])
  const month = frames[frame]?.month
  const closing = frame >= frames.length
  const moment = frames[frame]?.item
  const id = moment?.source === 'youtube' ? videoId(moment) : null
  function play() { if (frame < 0 || closing || reduced) setFrame(0); setPlaying(!reduced) }
  function seek(next: number) { setPlaying(false); setFrame(Math.max(0, Math.min(frames.length, next))) }
  return <section className={`journey${playing ? ' is-playing' : ''}`} aria-label="Your year in motion" data-journey-controls>
    <div className="journey-heading"><p className="eyebrow">THE JOURNEY / {rewind.year}</p><span>{reduced ? 'At your pace · reduced motion' : `About ${Math.round((frames.length + 1) * frameMs / 1000)} seconds · no sound`}</span></div>
    <div className={`journey-canvas ${closing ? 'journey-closing' : ''}`}>
      {frame < 0 ? <div className="journey-poster"><p className="journey-kicker">One year. So many things made.</p><h2>Watch the pieces<br />come together.</h2><div className="poster-stack" aria-hidden="true">{favorites.slice(-3).map((item, i) => <div key={item.id} style={{ '--tilt': `${(i - 1) * 7}deg` } as React.CSSProperties}><span>{sourceNames[item.source]}</span><strong>{item.title}</strong></div>)}</div><p>{favorites.length} selected moments. Your public year, in sequence.</p><button onClick={play}>{reduced ? 'Explore my journey' : '▶ Play my year'}</button></div> : closing ? <div className="journey-ending" key="ending"><p className="journey-kicker">Look at what you put into the world.</p><h2>It all adds up<br />to you.</h2><div className="journey-collage">{favorites.map((item, i) => <a href={item.url} target="_blank" rel="noreferrer" key={item.id} style={{ '--order': i } as React.CSSProperties}><span>{sourceNames[item.source]}</span>{item.source === 'youtube' && videoId(item) && <img src={`https://i.ytimg.com/vi/${videoId(item)}/hqdefault.jpg`} alt="" loading="lazy" onError={e => { e.currentTarget.hidden = true }} />}<strong>{item.title}</strong></a>)}</div>{!favorites.length && <p>Your collected totals are on the share card below.</p>}<p className="journey-signature">{rewind.displayName} · {rewind.year}</p></div> : <div className="journey-month" key={`${month.key}-${moment?.id ?? 'empty'}`}><span className="month-number" aria-hidden="true">{month.key.slice(5)}</span><div className="month-content"><p className="journey-kicker">{rewind.year} / CHAPTER {Number(month.key.slice(5))}</p><h2>{month.label}</h2><div className="month-counts">{month.counts.map(count => <span key={count.source}><strong>{count.value.toLocaleString()}</strong> {count.label}</span>)}</div>
      {moment ? <a className={`journey-moment moment-${moment.source}`} href={moment.url} target="_blank" rel="noreferrer">{id && <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" onError={e => { e.currentTarget.hidden = true }} />}<div><span>{sourceNames[moment.source]} · Selected highlight</span><h3>{moment.title}</h3>{moment.description && <p>{moment.description}</p>}<small>{moment.date.slice(0, 10)}{moment.source === 'github' ? ' · latest collected commit' : ''} ↗</small></div></a> : <p className="quiet-month">{month.counts.length ? 'Work happened here, even without a selected highlight.' : 'No collected activity is represented here. That doesn’t mean nothing happened.'}</p>}
      </div></div>}
    </div>
    <div className="journey-timeline" aria-label="Journey chapters">{months.map(m => <button key={m.key} aria-label={`Journey: ${m.label}`} aria-current={month?.key === m.key ? 'step' : undefined} className={frame >= frames.findIndex(f => f.month.key === m.key) ? 'reached' : ''} onClick={() => seek(frames.findIndex(f => f.month.key === m.key))}><span>{m.label.slice(0, 3)}</span><i style={{ height: `${Math.min(36, 6 + m.counts.reduce((sum, c) => sum + Math.log2(c.value + 1) * 4, 0))}px` }} /></button>)}<button aria-label="Journey: Finale" aria-current={closing ? 'step' : undefined} onClick={() => seek(frames.length)}>★</button></div>
    <div className="journey-controls"><button className="secondary small" disabled={frame <= 0} onClick={() => seek(frame - 1)}>← Previous chapter</button><button className="small" onClick={() => playing ? setPlaying(false) : play()}>{playing ? 'Pause journey' : closing ? 'Replay journey' : frame < 0 ? 'Start journey' : reduced ? 'Restart journey' : 'Resume journey'}</button><button className="secondary small" disabled={closing} onClick={() => seek(frame + 1)}>Next chapter →</button></div>
    <p className="fine">Monthly figures reflect collected public activity, not a streak. {rewind.factSheet.sources.some(s => !s.monthlyCounts) ? 'This older snapshot has no full monthly totals; only its saved highlights are represented. ' : ''}Missing or partial sources remain incomplete. The static image below keeps your totals; the journey link keeps your selected moments.</p>
  </section>
}
