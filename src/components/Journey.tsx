import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { Highlight } from '../lib/journey'
import type { Rewind } from '../lib/types'
import { monthWave, shortDate, sourceNames, tapeTracks, yearPosition } from '../lib/journey'
import { cardStats, coverageLabel } from '../lib/story'
import type { Personal } from '../lib/personal'
import { hasWords } from '../lib/personal'
import SourceIcon from './SourceIcon'
import Cassette from './Cassette'
import Odometer from './Odometer'
import { wait } from '../lib/tapeMotion'
import { hush, setSound, soundAvailable, soundOn, sounds, startMusic, stopMusic } from '../lib/tapePlayer'
import { beatFor, energyAt } from '../lib/tapeSynth'
import { prepareTrack, artworkSnapshot, allArtworkSettled } from '../lib/artwork'
import type { Artwork } from '../lib/artwork'

const LABEL_MS = 2500, YEAR_MS = 3500, INSERT_MS = 800, REWIND_MS = 1300
const lane: Record<Highlight['source'], number> = { github: 22, substack: 44, youtube: 66 }

function Art({ item, artwork }: { item: Highlight; artwork: Artwork | null }) {
  return <div className={`side-art art-${item.source}${artwork ? ' prepared-art' : ''}`}>
    {artwork ? <><img className="prepared-image" src={artwork.imageUrl} alt="" />{artwork.siteUrl && <a className="prepared-caption" href={artwork.siteUrl} target="_blank" rel="noreferrer">{artwork.kind === 'screenshot' ? 'Screenshot of' : 'Social preview from'} {new URL(artwork.siteUrl).hostname} ↗</a>}</>
      : <span aria-hidden="true">{item.title}</span>}
  </div>
}

export default function Journey({ rewind, selected, personal, wordsFromLink }: { rewind: Rewind; selected: string[]; personal: Personal; wordsFromLink: boolean }) {
  const tracks = tapeTracks(rewind, selected)
  const wave = monthWave(rewind)
  const months = wave.rows.length
  const trackMs = Math.round(Math.min(3200, Math.max(2200, 26000 / Math.max(1, tracks.length))))
  const end = tracks.length + 2
  const [frame, setFrame] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [preparing, setPreparing] = useState(false)
  // Moments between frames: the tape dropping into the deck, or winding back to the start.
  const [moving, setMoving] = useState<'insert' | 'rewind' | null>(null)
  const [artwork, setArtwork] = useState<Record<string, Artwork | null> | null>(null)
  const [sound, setSoundState] = useState(soundOn)
  const request = useRef(0)
  const root = useRef<HTMLElement>(null)
  const timeline = useRef<HTMLDivElement>(null)
  useEffect(() => () => { request.current++ }, [])
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => { setReduced(query.matches); if (query.matches) setPlaying(false) }
    query.addEventListener('change', change); return () => query.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    if (!playing || frame >= end) return
    const timer = setTimeout(() => { setFrame(frame + 1); if (frame + 1 >= end) setPlaying(false) }, frame === 0 ? LABEL_MS : frame === 1 ? YEAR_MS : trackMs)
    return () => clearTimeout(timer)
  }, [playing, frame, end, trackMs])
  useEffect(() => {
    const pause = () => { if (document.hidden) setPlaying(false) }
    document.addEventListener('visibilitychange', pause); return () => document.removeEventListener('visibilitychange', pause)
  }, [])
  // Keep the current chapter visible in the strip on small screens, without scrolling the page.
  useEffect(() => {
    const strip = timeline.current, button = strip?.children[frame] as HTMLElement | undefined
    if (strip && button) strip.scrollLeft = button.offsetLeft - strip.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2
  }, [frame])
  const totalSeconds = Math.round((LABEL_MS + YEAR_MS + trackMs * tracks.length) / 1000)
  const current = frame >= 2 && frame < end ? tracks[frame - 2] : undefined
  const reachedTracks = frame >= end ? tracks.length : Math.max(0, frame - 1)
  const head = current ? yearPosition(rewind, current.date, months) : frame === 1 ? 1 : 0
  const points = tracks.map(t => ({ x: yearPosition(rewind, t.date, months) * 100, y: lane[t.source] }))
  const busiest = wave.rows.reduce((a, b) => b.commits > a.commits ? b : a, wave.rows[0])
  // Where the music is in the year: following the sweep on the overview, then each track's own month.
  const scene = useRef({ frame, started: 0 })
  useEffect(() => { scene.current = { frame, started: performance.now() } }, [frame, playing])
  const score = useRef<{ beat: number; untilDownbeat: () => number; energy: () => number }>({ beat: 0, untilDownbeat: () => 0, energy: () => 0 })
  useEffect(() => {
    const elapsed = () => performance.now() - scene.current.started
    score.current = {
      beat: beatFor(trackMs / 1000),
      untilDownbeat: () => { const { frame: f } = scene.current; return Math.max(0, (f === 0 ? LABEL_MS + YEAR_MS : f === 1 ? YEAR_MS : trackMs) - elapsed()) / 1000 },
      energy: () => { const { frame: f } = scene.current; return f < 1 ? 0 : energyAt(wave, f === 1 ? elapsed() / YEAR_MS : yearPosition(rewind, tracks[f - 2]?.date ?? '', months)) },
    }
  })
  useEffect(() => {
    if (!playing || !sound) return
    const { beat, untilDownbeat } = score.current
    startMusic(beat, untilDownbeat(), () => score.current.energy())
    return () => stopMusic()
  }, [playing, sound])
  useEffect(() => { if (playing && frame >= 2 && frame < end) sounds.track(frame - 2) }, [playing, frame, end])
  const wasPlaying = useRef(false)
  useEffect(() => { if (wasPlaying.current && !playing && frame >= end) sounds.finish(); wasPlaying.current = playing }, [playing, frame, end])
  useEffect(() => () => hush(), [])
  async function startAt(next: number, autoplay: boolean) {
    const token = ++request.current
    setPlaying(false)
    const move = !autoplay ? null : frame < 0 ? 'insert' : frame >= end ? 'rewind' : null
    setMoving(move)
    if (move === 'insert') sounds.insert(); else if (move === 'rewind') sounds.rewind(REWIND_MS / 1000)
    const moved = move && wait(move === 'insert' ? INSERT_MS : REWIND_MS)
    const pending = Promise.all(tracks.map(item => prepareTrack(rewind.slug, item)))
    if (!allArtworkSettled(rewind.slug, tracks)) {
      setPreparing(true)
      await new Promise<void>(resolve => { const timer = setTimeout(resolve, 3000); void pending.then(() => { clearTimeout(timer); resolve() }) })
    }
    await moved
    if (token !== request.current) return
    setArtwork(artworkSnapshot(rewind.slug, tracks))
    setPreparing(false); setMoving(null); setFrame(next); setPlaying(autoplay)
  }
  function play() {
    if (moving) return
    // The finale is taller than the other frames, so bring the screen back before winding to the start.
    if (root.current && root.current.getBoundingClientRect().top < 0) root.current.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    if (frame < 0 || frame >= end || reduced || !artwork) { if (reduced) sounds.key(); void startAt(0, !reduced); return }
    sounds.key(); setPlaying(true)
  }
  function seek(next: number) {
    const target = Math.max(0, Math.min(end, next))
    hush(); sounds.key()
    if ((!artwork || moving) && target >= 2 && target < end) { void startAt(target, false); return }
    request.current++; setPreparing(false); setMoving(null); setPlaying(false); setFrame(target)
  }
  const chapters = [{ label: 'Label', aria: 'Label' }, { label: 'Year', aria: 'Year' }, ...tracks.map((t, i) => ({ label: String(i + 1), aria: `Track ${i + 1}, ${t.title}` })), { label: 'End', aria: 'Finale' }]
  const rewinding = moving === 'rewind'
  const showWave = (frame >= 1 && frame < end) || rewinding
  const wound = rewinding || frame < 0 ? 0 : frame / end
  const loaded = frame >= 0 || moving === 'insert'
  return <section ref={root} className={`journey${playing ? ' is-playing' : ''}${moving ? ` is-${moving}` : ''}`} aria-label="Your year in motion" data-journey-controls>
    <div className="journey-heading"><p className="eyebrow">Your year in motion</p><span>{reduced ? 'At your pace · reduced motion' : `About ${totalSeconds} seconds`}</span>{soundAvailable() && <button className="small sound-toggle" aria-pressed={sound} onClick={() => { setSound(!sound); setSoundState(!sound) }}><span aria-hidden="true">♪ </span><span>Sound<span aria-hidden="true"> {sound ? 'on' : 'off'}</span></span></button>}</div>
    {preparing && <p className="art-preparing" role="status">Preparing your tape…</p>}
    <div className={`journey-canvas frame-${frame < 0 ? 'poster' : rewinding ? 'rewind' : frame === 0 ? 'label' : frame === 1 ? 'year' : frame >= end ? 'end' : 'track'}`}>
      {frame < 0 && <div className="journey-poster">
        <Cassette name={rewind.displayName} year={rewind.year} large look={personal} title={personal.title} />
        <p>{tracks.length} {tracks.length === 1 ? 'track' : 'tracks'} in date order, with the year’s public activity as the waveform.</p>
        <button disabled={preparing || !!moving} onClick={play}>{preparing ? 'Preparing your tape…' : reduced ? 'Explore your tape' : '▶ Play your tape'}</button>
      </div>}
      {frame === 0 && <div className="journey-label" key="label"><h2><span>{rewind.displayName}</span><span className="journey-label-year">{rewind.year}</span></h2>{personal.title && <p className="journey-title">{personal.title}</p>}<ul className="journey-label-stats">{cardStats(rewind).map(s => <li key={s.label}><strong><Odometer value={s.value} /></strong> {s.label}</li>)}</ul></div>}
      {rewinding && <div className="journey-rewinding"><h2><span aria-hidden="true">◀◀ </span>Rewinding</h2></div>}
      {frame === 1 && <div className="journey-year" key="year"><h2>The year at a glance</h2>
        <p className="fine">{wave.hasTotals ? <>White bars are GitHub commits; yellow bars are posts and videos published. Hatched months are quiet in public data, not zero effort.{busiest?.commits ? ` Busiest commit month: ${busiest.label}, ${busiest.commits.toLocaleString()}.` : ''}</> : 'This older snapshot has no monthly totals, so only your tracks are placed on the year.'}</p>
        <ul className="visually-hidden">{wave.rows.map(r => <li key={r.key}>{r.label}: {r.counts.length ? r.counts.map(c => `${c.value} ${c.label}`).join(', ') : 'no collected public activity'}</li>)}</ul>
      </div>}
      {current && <article className={`journey-track track-${current.source}`} key={current.id}>
        <Art item={current} artwork={artwork?.[current.id] ?? null} />
        <div><p className="track-kicker">Track {String(frame - 1).padStart(2, '0')} / {String(tracks.length).padStart(2, '0')} · {sourceNames[current.source]} · {shortDate(current.date)}</p>
          <h2><a href={current.url} target="_blank" rel="noreferrer">{current.title} <span aria-hidden="true">↗</span></a></h2>
          {personal.notes[current.id]?.trim() ? <p className="liner-note">{personal.notes[current.id]}</p> : current.description && <p>{current.description}</p>}
          <p className="fine">{current.source === 'github' ? 'Date is the latest collected commit, not the launch.' : current.source === 'youtube' ? 'Opens on YouTube.' : 'Opens on Substack.'}</p></div>
      </article>}
      {frame >= end && !rewinding && <div className="journey-ending" key="end">
        <h2>{rewind.displayName}</h2>
        {tracks.length ? <ol className="jcard-list">{tracks.map((t, i) => <li key={t.id} style={{ '--order': i } as CSSProperties}><span className="n">{String(i + 1).padStart(2, '0')}</span><SourceIcon source={t.source} /><a href={t.url} target="_blank" rel="noreferrer"><span className="visually-hidden">{sourceNames[t.source]}: </span>{t.title}</a>{personal.notes[t.id]?.trim() && <p className="liner-note">{personal.notes[t.id]}</p>}</li>)}</ol>
          : <p className="jcard-empty">No tracks on this tape. Your collected totals are below.</p>}
        <footer className="jcard-summary">
          <ul className="jcard-stats">{cardStats(rewind).map(s => <li key={s.label}><strong>{s.value.toLocaleString()}</strong> {s.label.replace('default branches', 'default\u00a0branches')}</li>)}</ul>
          <p className="fine">{coverageLabel(rewind)}</p>
        </footer>
      </div>}
      {showWave && <div className="wave" aria-hidden="true">
        <div className="wave-bars">{wave.rows.map((r, i) => <div key={r.key} className={`wave-month${r.quiet ? ' quiet' : ''}`} style={{ '--i': i } as CSSProperties}>
          {r.commits > 0 && <i className="w-commits" style={{ height: `${Math.max(4, r.commits / wave.maxCommits * 100)}%` }} />}
          {r.published > 0 && <i className="w-published" style={{ height: `${Math.max(4, r.published / wave.maxPublished * 55)}%` }} />}
          <span>{r.label.slice(0, 3)}</span></div>)}</div>
        <svg className="wave-line" viewBox="0 0 100 100" preserveAspectRatio="none">{!rewinding && points.slice(1, reachedTracks).map((p, i) => <line key={i} x1={points[i].x} y1={points[i].y} x2={p.x} y2={p.y} vectorEffect="non-scaling-stroke" />)}</svg>
        {points.slice(0, reachedTracks).map((p, i) => <span key={i} className={`wave-star${i === frame - 2 ? ' now' : ''}`} style={{ left: `${p.x}%`, top: `${p.y}%`, '--x': p.x / 100 } as CSSProperties}>{i + 1}</span>)}
        <span className={`playhead${rewinding ? ' rewind' : frame === 1 ? ' sweep' : ''}`} style={{ left: `${head * 100}%` }} />
      </div>}
    </div>
    <div ref={timeline} className="journey-timeline" role="group" aria-label="Tape chapters">{chapters.map((c, i) => <button key={i} aria-label={`Journey: ${c.aria}`} aria-current={frame === i ? 'step' : undefined} className={frame >= i ? 'reached' : ''} onClick={() => seek(i)}>{c.label}</button>)}</div>
    <div className="journey-controls"><div className={`deck-bay${loaded ? ' loaded' : ''}`} aria-hidden="true">{loaded && <Cassette name={rewind.displayName} year={rewind.year} progress={wound} look={personal} />}</div><button className="secondary small" disabled={frame <= 0} onClick={() => seek(frame - 1)}>← Previous</button><button className="small play-key" disabled={preparing} onClick={() => { if (playing) { sounds.key(); setPlaying(false) } else play() }}>{rewinding ? 'Rewinding…' : playing ? 'Pause' : frame >= end ? 'Replay your tape' : frame < 0 ? 'Start' : reduced ? 'Restart' : 'Resume'}</button><button className="secondary small" disabled={frame >= end} onClick={() => seek(frame + 1)}>Next →</button></div>
    {wordsFromLink && hasWords(personal) && <p className="fine journey-note words-note" role="note">The title and notes on this tape were written by whoever shared this link, not checked by Shipped It.</p>}
    <p className="fine journey-note">Monthly figures are collected public activity, not a streak. {wave.hasTotals ? '' : 'This older snapshot has no full monthly totals. '}Missing or partial sources stay incomplete. The share link and image keep these tracks.</p>
  </section>
}
