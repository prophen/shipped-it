import type { CSSProperties } from 'react'
import { SHELLS, STICKERS } from '../lib/personal'
import type { Look, StickerId } from '../lib/personal'

const FULL = 1, EMPTY = 0.5
/** Tape is conserved: whatever leaves the left spool (by area) lands on the right one. */
function wound(amount: number) { return Math.sqrt(EMPTY ** 2 + (FULL ** 2 - EMPTY ** 2) * amount) }
export function Sticker({ id }: { id: StickerId }) {
  const { path, fill } = STICKERS[id]
  return <svg className="sticker" viewBox="-2 -2 28 28" aria-hidden="true" strokeLinejoin="round"><path d={path} fill="#fff" stroke="#fff" strokeWidth="5" /><path d={path} fill={fill} stroke="#121212" strokeWidth="1.5" /></svg>
}

/** `progress` is how much tape sits on the right-hand spool, 0–1. `writing` pens the name onto a blank label. */
export default function Cassette({ name, year, large = false, progress = 0, writing = false, look, title }: { name: string; year: number; large?: boolean; progress?: number; writing?: boolean; look?: Look; title?: string }) {
  const at = Math.min(1, Math.max(0, progress)), shell = look && look.shell !== 'ink' ? SHELLS[look.shell] : null
  return <div className={`cassette${large ? ' big' : ''}${writing ? ' writing' : ''}`} aria-hidden="true" style={{ '--left': wound(1 - at).toFixed(3), '--right': wound(at).toFixed(3), ...(shell ? { '--shell': shell.shell, '--tray': shell.tray } : {}) } as CSSProperties}>
    <div className="cassette-label"><small className="cassette-edition">{title && <span className="cassette-title">{title}</span>}<span>{year} REWIND</span></small><span className="cassette-name">{name}</span><i /></div>
    <div className="cassette-window"><span className="spool left"><span className="reel" /></span><span className="spool right"><span className="reel" /></span></div>
    {look?.sticker && <Sticker id={look.sticker} />}
  </div>
}
