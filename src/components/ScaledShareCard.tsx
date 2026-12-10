import { useLayoutEffect, useRef, useState } from 'react'
import type { Rewind } from '../lib/types'
import type { Look } from '../lib/personal'
import type { Highlight } from '../lib/journey'
import { cardStats, coverageLabel } from '../lib/story'
import { ShareCard } from './ShareCard'

export default function ScaledShareCard({ rewind, tracks, look }: { rewind: Rewind; tracks: Highlight[]; look: Look }) {
  const container = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useLayoutEffect(() => {
    if (!container.current) return
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / 1200))
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [])
  return <div ref={container} className="share-card-frame" role="img" aria-label={`${rewind.sample ? 'Sample. ' : ''}${rewind.displayName}. ${tracks.length ? `Tracks: ${tracks.map(t => t.title).join('; ')}.` : rewind.narrative.headline} ${cardStats(rewind).map(s => `${s.value} ${s.label}`).join('. ')}. ${coverageLabel(rewind)}`}>
    <div aria-hidden="true" style={{ width: 1200, height: 630, transform: `scale(${scale})`, transformOrigin: 'top left' }}><ShareCard rewind={rewind} tracks={tracks} look={look} /></div>
  </div>
}
