import { useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import type { GenerateResult, Rewind as RewindData } from '../lib/types'
import { getRewind } from '../lib/api'
import { copyText } from '../lib/clipboard'
import { cardStats, coverageLabel } from '../lib/story'
import { allHighlights, defaultFavorites, journeyLink, MAX_FAVORITES, readFavorites, selectionOrigin, shareImagePath, sourceNames, tapeTracks } from '../lib/journey'
import Crate from '../components/Crate'
import ArtworkPreloader from '../components/ArtworkPreloader'
import Tape from '../components/Tape'
import Journey from '../components/Journey'
import CoverageNote from '../components/CoverageNote'
import ScaledShareCard from '../components/ScaledShareCard'
import VideoExport from '../components/VideoExport'
import TapeDesign from '../components/TapeDesign'
import EditName from '../components/EditName'
import LinerNotes from '../components/LinerNotes'
import { isPlayHash, personalLink, readLook, readWords } from '../lib/personal'
import type { Personal } from '../lib/personal'
import Odometer from '../components/Odometer'
import { flyToTape, refuseTrack } from '../lib/tapeMotion'

const steps = [
  { name: 'Label', title: 'Your year, on tape.' },
  { name: 'Crate', title: 'Dig through the crate.' },
  { name: 'Play', title: 'Play your tape.' },
] as const
const PLAY = steps.length - 1

export default function Rewind({ slug, initial }: { slug: string; initial?: GenerateResult }) {
  const [rewind, setRewind] = useState<RewindData | null>(initial?.rewind ?? null)
  const [index, setIndex] = useState(() => isPlayHash(window.location.hash) ? PLAY : 0)
  const [error, setError] = useState('')
  const [slow, setSlow] = useState(false)
  const [status, setStatus] = useState('')
  const [copied, setCopied] = useState<{ value: string } | null>(null)
  const [copyFailed, setCopyFailed] = useState<string | null>(null)
  const shareLinkInput = useRef<HTMLInputElement>(null)
  const [tokenSaved, setTokenSaved] = useState(false)
  const [favorites, setFavorites] = useState<string[] | null>(null)
  const selected = favorites ?? (rewind ? readFavorites(rewind, window.location.search) : [])
  const [changes, setChanges] = useState<Partial<Personal>>({})
  const heading = useRef<HTMLHeadingElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const first = useRef(true)
  useEffect(() => {
    if (initial) return
    let active = true
    getRewind(slug).then(data => { if (active) setRewind(data) }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [slug, initial])
  useEffect(() => {
    if (rewind || error) return
    const timer = setTimeout(() => setSlow(true), 3000)
    return () => clearTimeout(timer)
  }, [rewind, error])
  useEffect(() => {
    if (!rewind) return
    if (first.current) { first.current = false; if (index === 0) return }
    heading.current?.focus({ preventScroll: true }); window.scrollTo({ top: 0 })
  }, [index, rewind])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"],[data-journey-controls]')) return
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault(); setIndex(i => Math.min(PLAY, Math.max(0, i + (event.key === 'ArrowRight' ? 1 : -1))))
      }
    }
    if (rewind) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [rewind])
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(null), 3000)
    return () => clearTimeout(timer)
  }, [copied])
  async function copy(value: string, label: string) {
    setCopyFailed(null)
    try { await copyText(value); setCopied({ value }); setStatus(label) }
    catch {
      setCopied(null)
      setCopyFailed(value)
      setStatus('Automatic copying is unavailable. Select and copy the link or token manually.')
      if (shareLinkInput.current?.value === value) {
        shareLinkInput.current.focus({ preventScroll: true })
        shareLinkInput.current.select()
        shareLinkInput.current.setSelectionRange(0, value.length)
      }
    }
  }
  function swipe(event: TouchEvent) {
    if (!touch.current) return
    const dx = event.changedTouches[0].clientX - touch.current.x, dy = event.changedTouches[0].clientY - touch.current.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) setIndex(i => Math.min(PLAY, Math.max(0, i + (dx < 0 ? 1 : -1))))
    touch.current = null
  }
  if (error) return <main className="message-page"><h1>This rewind couldn’t load.</h1><p role="alert">{error}</p><button onClick={() => window.location.reload()}>Try again</button> <a className="button" href="/r/sample-2026">Play the sample</a><a href="/">Make your own</a></main>
  if (!rewind) return <main className="message-page" role="status"><p className="eyebrow">Opening your year</p><h1>A little history<br />is on its way.</h1><p>{slow ? 'Still connecting. Storage may be waking up; this can take a moment.' : 'Loading your saved rewind…'}</p></main>

  const suggested = defaultFavorites(rewind)
  const tracks = tapeTracks(rewind, selected)
  const trackIds = tracks.map(t => t.id)
  const isSuggested = trackIds.length === suggested.length && suggested.every(id => trackIds.includes(id))
  const origin = selectionOrigin(window.location.search, favorites !== null)
  const words = readWords(allHighlights(rewind), window.location.hash)
  const personal: Personal = { ...readLook(window.location.search), ...words, ...changes }
  const wordsFromLink = changes.title === undefined && changes.notes === undefined
  const change = (next: Partial<Personal>) => setChanges(current => ({ ...current, ...next }))
  const link = personalLink(journeyLink(window.location.origin, rewind.slug, trackIds), trackIds, personal)
  const failed = rewind.factSheet.sources.filter(s => s.status !== 'ok')
  function toggle(id: string, button?: HTMLElement) {
    const title = allHighlights(rewind!).find(i => i.id === id)?.title ?? 'that item'
    if (selected.includes(id)) { const next = selected.filter(v => v !== id); setFavorites(next); setStatus(`Removed “${title}”. ${next.length} of ${MAX_FAVORITES} tracks.`); return }
    if (selected.length >= MAX_FAVORITES) { refuseTrack(); setStatus(`The tape is full (${MAX_FAVORITES} of ${MAX_FAVORITES}). Remove a track to add “${title}”.`); return }
    const next = [...selected, id]; setFavorites(next)
    setStatus(`Added “${title}” as track ${tapeTracks(rewind!, next).findIndex(t => t.id === id) + 1}. ${next.length} of ${MAX_FAVORITES} tracks.`)
    if (button) flyToTape(button, id, title)
  }
  const step = steps[index]
  return <main className="player">
    {initial?.deleteToken && !tokenSaved && <aside className="token-notice"><strong>Keep your delete token.</strong><p>It is shown only in this session. Save it before leaving; it never appears in your public link. Use it on the <a href="/delete">delete page</a>.</p><code>{initial.deleteToken}</code><div className="actions"><button className="small secondary" onClick={() => void copy(initial.deleteToken!, 'Delete token copied.')}>Copy token</button><button className="small secondary" onClick={() => setTokenSaved(true)}>I saved it</button></div></aside>}
    {initial?.reused && <p className="fine">Opening an existing snapshot. Use your saved delete token to edit its name.</p>}
    {!rewind.sample && <EditName name={rewind.displayName} slug={rewind.slug} initialToken={initial?.deleteToken} onSaved={displayName => { setRewind(current => current ? { ...current, displayName } : current); setStatus('Name saved. Your tracks, design and notes are unchanged.') }} />}
    <ArtworkPreloader slug={rewind.slug} tracks={tracks} />
    <nav className="steps" aria-label="Rewind steps">{steps.map((s, i) => <button key={s.name} aria-label={`Step ${i + 1}: ${s.name}`} aria-current={i === index ? 'step' : undefined} onClick={() => setIndex(i)}><span>{i + 1}</span>{s.name}</button>)}</nav>
    <div className="player-body">
      <div className="story-stage" onTouchStart={event => {
        touch.current = null
        if ((event.target as HTMLElement).closest('button,a,input,summary,label,[data-journey-controls]')) return
        touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }
      }} onTouchEnd={swipe}>
        <div className={`story-content story-${step.name.toLowerCase()}`} key={index}>
          <p className="eyebrow">{rewind.sample ? 'A sample year' : rewind.displayName} <span>/ {rewind.year}</span></p>
          <h1 ref={heading} tabIndex={-1}>{step.title}</h1>
          {index === 0 && <>
            <p className="story-lede">What we could read from your public sources is in the crate. Pick up to nine pieces for your tape; play them back in date order.</p>
            <div className="intro-actions"><button onClick={() => setIndex(1)}>Dig through the crate →</button><button className="secondary" onClick={() => setIndex(PLAY)}>▶ Play your tape</button></div>
            <div className="intro-stats">{cardStats(rewind).map(stat => <div key={stat.label}><strong><Odometer value={stat.value} /></strong><span>{stat.label}</span></div>)}</div>
            <TapeDesign name={rewind.displayName} year={rewind.year} progress={tracks.length / MAX_FAVORITES} personal={personal} onChange={change} />
            {failed.map(s => <p key={s.source} className="source-failed" role="note">We couldn’t read {sourceNames[s.source]}, so nothing from it is counted.</p>)}
            <p className="coverage-line">{coverageLabel(rewind)}</p>
            <details className="about-data"><summary>About this data</summary>{rewind.factSheet.sources.map(s => <CoverageNote key={s.source} facts={s} />)}<p className="fine">Private work and anything outside each source’s stated scope isn’t counted here.</p></details>
          </>}
          {index === 1 && <Crate rewind={rewind} tracks={trackIds} suggested={suggested} onToggle={toggle} />}
          {index === PLAY && <>
            <Journey key={trackIds.join('|')} rewind={rewind} selected={trackIds} personal={personal} wordsFromLink={wordsFromLink} />
            <LinerNotes tracks={tracks} personal={personal} onChange={notes => change({ notes })} />
            <VideoExport key={`video:${rewind.displayName}:${trackIds.join('|')}`} rewind={rewind} selected={trackIds} personal={personal} />
            <section className="share-actions" aria-label="Share this rewind"><h2>Share the tape</h2><p className="fine">The link keeps these {tracks.length} tracks, your design and your notes. It can’t edit or delete the rewind.</p><div className="actions"><button onClick={() => void copy(link, 'Rewind link copied.')}>{copied?.value === link ? 'Link copied!' : 'Copy share link'}</button><a className="button secondary" href={shareImagePath(rewind.slug, trackIds, personal)} target="_blank" rel="noreferrer">Open share image</a><a href="/">Make your own rewind</a></div><input ref={shareLinkInput} aria-label="Share link" aria-describedby={copyFailed === link ? "share-copy-error" : undefined} readOnly value={link} onFocus={e => e.target.select()} />{copyFailed === link && <p id="share-copy-error" role="alert">Your browser couldn’t copy the link automatically. The link is selected above; touch and hold it, then choose Copy.</p>}</section>
            <h2 className="share-card-heading">Share image</h2><p className="fine">{tracks.length ? 'What people see when you paste your share link: these tracks, with your totals underneath.' : 'What people see when you paste your share link. Add tracks and they appear here.'}</p><ScaledShareCard rewind={rewind} tracks={tracks} look={personal} />
          </>}
        </div>
      </div>
      <Tape name={rewind.displayName} year={rewind.year} personal={personal} tracks={tracks} origin={origin} isSuggested={isSuggested} onToggle={toggle} onSuggested={() => { setFavorites(suggested); setStatus(`Suggested tracks restored. ${suggested.length} of ${MAX_FAVORITES} tracks.`) }} onClear={() => { setFavorites([]); setStatus('Tape cleared. 0 of 9 tracks.') }} onPlay={index === PLAY ? undefined : () => setIndex(PLAY)} />
    </div>
    <p role="status" aria-live="polite" className="copy-status">{status}</p>
    <footer className="player-controls"><button className="secondary" disabled={index === 0} onClick={() => setIndex(i => i - 1)}>← Back</button><span>{index + 1} / {steps.length}</span><button onClick={() => setIndex(index === PLAY ? 0 : index + 1)}>{index === PLAY ? 'Start over ↺' : `${steps[index + 1].name} →`}</button></footer>
    <p className="fine player-disclosure">{rewind.sample ? 'Sample snapshot from real public sources.' : rewind.status === 'fallback' ? 'This recap is built directly from your public data.' : 'AI-edited copy. Every count comes from the collected facts.'} Anyone with this link can view it. <a href="/privacy">Privacy</a> · <a href="/delete">Delete with your token</a></p>
  </main>
}
