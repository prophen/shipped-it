import { useEffect, useRef } from 'react'
import Cassette from './Cassette'

/** The wait while a rewind is generated. Deliberately has no percentage: the server does not report one. */
export default function RecordingTape({ name, year, elapsed }: { name: string; year: number; elapsed: number }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => { root.current?.scrollIntoView?.({ block: 'nearest' }) }, [])
  return <div className="recording" ref={root}>
    <Cassette key={name} name={name} year={year} writing />
    <div className="recording-note">
      <p className="recording-light" aria-hidden="true"><span className="loading-dot" />REC <span className="recording-time">{String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}</span></p>
      <p role="status" aria-live="polite">{elapsed < 8 ? 'Connecting to storage and reading public history…' : elapsed < 40 ? 'Collecting pages and checking coverage…' : 'Still working. Sources or storage may be taking longer…'}</p>
    </div>
  </div>
}
