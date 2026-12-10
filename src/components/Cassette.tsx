import type { CSSProperties } from 'react'

const FULL = 1, EMPTY = 0.5
/** Tape is conserved: whatever leaves the left spool (by area) lands on the right one. */
function wound(amount: number) { return Math.sqrt(EMPTY ** 2 + (FULL ** 2 - EMPTY ** 2) * amount) }

/** `progress` is how much tape sits on the right-hand spool, 0–1. `writing` pens the name onto a blank label. */
export default function Cassette({ name, year, large = false, progress = 0, writing = false }: { name: string; year: number; large?: boolean; progress?: number; writing?: boolean }) {
  const at = Math.min(1, Math.max(0, progress))
  return <div className={`cassette${large ? ' big' : ''}${writing ? ' writing' : ''}`} aria-hidden="true" style={{ '--left': wound(1 - at).toFixed(3), '--right': wound(at).toFixed(3) } as CSSProperties}>
    <div className="cassette-label"><small className="cassette-edition">{year} REWIND</small><span className="cassette-name">{name}</span><i /></div>
    <div className="cassette-window"><span className="spool left"><span className="reel" /></span><span className="spool right"><span className="reel" /></span></div>
  </div>
}
