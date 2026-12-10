import type { Highlight } from '../lib/journey'
import { MAX_NOTE } from '../lib/personal'
import type { Personal } from '../lib/personal'

export default function LinerNotes({ tracks, personal, onChange }: { tracks: Highlight[]; personal: Personal; onChange: (notes: Record<string, string>) => void }) {
  if (!tracks.length) return null
  const written = tracks.filter(t => personal.notes[t.id]?.trim()).length
  return <details className="liner-notes"><summary>Liner notes{written ? ` (${written} written)` : ': say why each track made the tape'}</summary>
    <p className="fine">One line each, up to {MAX_NOTE} characters. They play with the tape and appear in your video. They are stored only inside your share link, so anyone you send it to can read them.</p>
    <ol>{tracks.map(t => <li key={t.id}><label>{t.title}<input value={personal.notes[t.id] ?? ''} maxLength={MAX_NOTE} placeholder="Why this one?" onChange={e => onChange({ ...personal.notes, [t.id]: e.target.value })} /></label></li>)}</ol>
  </details>
}
