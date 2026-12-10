import { useEffect, useRef, useState } from 'react'
import type { TouchEvent } from 'react'
import type { GenerateResult, Rewind as RewindData } from '../lib/types'
import { getRewind } from '../lib/api'
import { storyScreens } from '../lib/story'
import StoryScreen from '../components/StoryScreen'
import { readFavorites, journeyLink, MAX_FAVORITES } from '../lib/journey'

export default function Rewind({ slug, initial }: { slug: string; initial?: GenerateResult }) {
  const [rewind, setRewind] = useState<RewindData | null>(initial?.rewind ?? null)
  const [index, setIndex] = useState(() => initial && window.location.hash === '#journey' ? storyScreens(initial.rewind).length - 1 : 0)
  const [error, setError] = useState('')
  const [slow, setSlow] = useState(false)
  const [copied, setCopied] = useState('')
  const [tokenSaved, setTokenSaved] = useState(false)
  const [favorites, setFavorites] = useState<string[] | null>(null)
  const selected = favorites ?? (rewind ? readFavorites(rewind, window.location.search) : [])
  const heading = useRef<HTMLHeadingElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const stories = rewind ? storyScreens(rewind) : []
  useEffect(() => {
    if (initial) return
    let active = true
    getRewind(slug).then(data => { if (active) { setRewind(data); if (window.location.hash === '#journey') setIndex(storyScreens(data).length - 1) } }).catch(e => { if (active) setError(e.message) })
    return () => { active = false }
  }, [slug, initial])
  useEffect(() => {
    if (rewind || error) return
    const timer = setTimeout(() => setSlow(true), 3000)
    return () => clearTimeout(timer)
  }, [rewind, error])
  useEffect(() => { heading.current?.focus({ preventScroll: true }) }, [index, rewind])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"],[data-journey-controls]')) return
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault(); setIndex(i => Math.min(stories.length - 1, Math.max(0, i + (event.key === 'ArrowRight' ? 1 : -1))))
      }
    }
    if (stories.length) window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [stories.length])
  async function copy(value: string, label: string) {
    try { await navigator.clipboard.writeText(value); setCopied(label) }
    catch { setCopied('Copy is unavailable here. Select and copy the link or token below.') }
  }
  function swipe(event: TouchEvent) {
    if (!touch.current) return
    const dx = event.changedTouches[0].clientX - touch.current.x, dy = event.changedTouches[0].clientY - touch.current.y
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) setIndex(i => Math.min(stories.length - 1, Math.max(0, i + (dx < 0 ? 1 : -1))))
    touch.current = null
  }
  if (error) return <main className="message-page"><h1>This rewind couldn’t load.</h1><p role="alert">{error}</p><button onClick={() => window.location.reload()}>Try again</button> <a className="button" href="/r/sample-2026">Play the sample</a><a href="/">Make your own</a></main>
  if (!rewind) return <main className="message-page" role="status"><p className="eyebrow">Opening your year</p><h1>A little history<br />is on its way.</h1><p>{slow ? 'Still connecting. Storage may be waking up; this can take a moment.' : 'Loading your saved rewind…'}</p></main>
  const story = stories[index], isCard = story.kind === 'card'
  const link = journeyLink(window.location.origin, rewind.slug, selected)
  function toggleFavorite(id: string) {
    const next = selected.includes(id) ? selected.filter(value => value !== id) : selected.length < MAX_FAVORITES ? [...selected, id] : selected
    setFavorites(next)
    setCopied(`${next.length} favorites selected for your journey.`)
  }
  return <main className="player">
    {initial?.deleteToken && !tokenSaved && <aside className="token-notice"><strong>Keep your delete token.</strong><p>It is shown only in this session. Save it before leaving; it never appears in your public link. Use it on the <a href="/delete">delete page</a>.</p><code>{initial.deleteToken}</code><div className="actions"><button className="small secondary" onClick={() => void copy(initial.deleteToken!, 'Delete token copied.')}>Copy token</button><button className="small secondary" onClick={() => setTokenSaved(true)}>I saved it</button></div></aside>}
    {initial?.reused && <p className="fine">Opening an existing snapshot. Its name and creator’s delete token are unchanged.</p>}
    <nav className="story-progress" aria-label="Story screens">{stories.map((s, i) => <button key={`${s.kind}-${i}`} aria-label={`Screen ${i + 1}: ${s.title}`} aria-current={i === index ? 'step' : undefined} className={i <= index ? 'visited' : ''} onClick={() => setIndex(i)}><span /></button>)}</nav>
    <div className="story-stage" onTouchStart={event => {
      touch.current = null
      if ((event.target as HTMLElement).closest('button,a,input,summary,[data-journey-controls]')) return
      touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }
    }} onTouchEnd={swipe}>
      <StoryScreen key={index} story={story} rewind={rewind} headingRef={heading} selected={selected} onToggle={toggleFavorite} onJourney={() => setIndex(stories.length - 1)} />
    </div>
    {isCard && <section className="share-actions" aria-label="Share this rewind"><div className="actions"><button onClick={() => void copy(link, 'Rewind link copied.')}>Copy share link ↗</button><a className="button secondary" href={`/og/${rewind.slug}.png`} target="_blank" rel="noreferrer">Open share image</a><a href="/">Make your own rewind</a></div><input aria-label="Share link" readOnly value={link} onFocus={e => e.target.select()} /></section>}
    <p role="status" aria-live="polite" className="copy-status">{copied}</p>
    <footer className="player-controls"><button className="secondary" disabled={index === 0} onClick={() => setIndex(i => i - 1)}>← Back</button><span>{index + 1} / {stories.length}</span><button onClick={() => isCard ? setIndex(0) : setIndex(i => i + 1)}>{isCard ? 'Play again ↺' : 'Next →'}</button></footer>
    <p className="player-hint">Use arrow keys, swipe, or the screen controls.</p>
    <p className="fine player-disclosure">{rewind.sample ? 'Sample snapshot from real public sources.' : rewind.status === 'fallback' ? 'AI is paused right now — this recap is built directly from your public data.' : 'AI-edited copy. Every count comes from the collected facts.'} Anyone with this link can view it. <a href="/privacy">Privacy</a> · <a href="/delete">Delete with your token</a></p>
  </main>
}
