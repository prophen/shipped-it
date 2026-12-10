import { useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Rewind } from '../lib/types'
import type { Story } from '../lib/story'
import { cardStats, coverageLabel } from '../lib/story'
import { ShareCard } from './ShareCard'
import CoverageNote from './CoverageNote'
import HighlightCard from './HighlightCard'
import HighlightGallery from './HighlightGallery'
import Journey from './Journey'
import SelectedFavorites from './SelectedFavorites'
import { allHighlights } from '../lib/journey'

export function ScaledShareCard({ rewind }: { rewind: Rewind }) {
  const container = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useLayoutEffect(() => {
    if (!container.current) return
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / 1200))
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [])
  return <div ref={container} className="share-card-frame" role="img" aria-label={`${rewind.sample ? 'Sample. ' : ''}${rewind.displayName}. ${rewind.narrative.headline} ${cardStats(rewind).map(s => `${s.value} ${s.label}`).join('. ')}. ${coverageLabel(rewind)}`}>
    <div aria-hidden="true" style={{ width: 1200, height: 630, transform: `scale(${scale})`, transformOrigin: 'top left' }}><ShareCard rewind={rewind} /></div>
  </div>
}
export default function StoryScreen({ story, rewind, headingRef, selected, onToggle, onJourney }: { story: Story; rewind: Rewind; headingRef: RefObject<HTMLHeadingElement | null>; selected: string[]; onToggle: (id: string) => void; onJourney: () => void }) {
  const stats = cardStats(rewind)
  const highlights = allHighlights(rewind)
  const favorites = highlights.filter(item => selected.includes(item.id))
  const spotlight = rewind.factSheet.sources.flatMap(source => { const item = [...highlights].reverse().find(i => i.source === source.source && selected.includes(i.id)); return item ? [item] : [] })
  return <div className={`story-content story-${story.kind}`}>
    <p className="eyebrow">{rewind.sample ? 'A sample year' : rewind.displayName} <span> / {rewind.year}</span></p>
    <h1 ref={headingRef} tabIndex={-1}>{story.title}</h1>
    {story.kind === 'intro' && <>
      <p className="story-lede">The things you made. The ideas you shared.</p>
      <div className="intro-actions"><button onClick={onJourney}>▶ Watch my year come together</button><span className="fine">Explore each source to choose your favorites.</span></div>
      {spotlight.length > 0 && <p className="fine">A preview of one selected favorite per source. Your full selection is listed below.</p>}
      {spotlight.length > 0 && <div className="highlight-grid intro-spotlight">{spotlight.map(item => <HighlightCard key={item.id} item={item} compact />)}</div>}
      <SelectedFavorites items={favorites} onToggle={onToggle} />
      <div className="intro-stats">{stats.map(stat => <div key={stat.label}><strong>{stat.value.toLocaleString()}</strong><span>{stat.label}</span></div>)}</div>
      <p className="coverage-line">{coverageLabel(rewind)}</p>
      <p className="fine">A record of what you made, shared, and put out into the world.</p>
    </>}
    {story.kind === 'source' && <>
      <SelectedFavorites items={favorites} onToggle={onToggle} />
      {story.facts.status === 'ok' ? <>
        <div className="source-count"><strong>{story.facts.coverage.count.toLocaleString()}</strong><span>{story.facts.source === 'github' ? 'repos with your commits' : story.facts.source === 'substack' ? 'posts published' : 'videos published'}</span></div>
        <p className="source-caption">{story.facts.coverage.completeness === 'complete' ? 'In the covered public scope and period.' : story.facts.coverage.completeness === 'imported' ? 'In your supplied archive.' : 'Observed so far. Collection is incomplete.'}</p>
        {story.facts.commits && <p>{story.facts.commits.count.toLocaleString()} default-branch commits observed{story.facts.commits.truncated ? ' · partial count' : ''}.</p>}
        {story.facts.items.length ? <HighlightGallery facts={story.facts} selected={selected} onToggle={onToggle} /> : <p>No items found in this source for the covered period. This does not mean you made nothing.</p>}
      </> : <p className="story-lede">We couldn’t read this source. Your other work still belongs here.</p>}
      <CoverageNote facts={story.facts} />
    </>}
    {story.kind === 'coverage' && <>
      <p className="story-lede">Every number has a boundary. Here’s yours.</p>
      <p>{coverageLabel(rewind)}</p>
      {rewind.factSheet.sources.map(s => <CoverageNote key={s.source} facts={s} />)}
      <p className="fine">Private work and anything outside the stated scope aren’t represented here. They still count.</p>
    </>}
    {story.kind === 'card' && <><p className="story-lede">Your favorites. Your chapters. A year that’s yours.</p><SelectedFavorites items={favorites} onToggle={onToggle} /><Journey key={selected.join('|')} rewind={rewind} selected={selected} /><h2 className="share-card-heading">Keep the proof.</h2><ScaledShareCard rewind={rewind} /></>}
  </div>
}
