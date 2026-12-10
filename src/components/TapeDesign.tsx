import type { CSSProperties } from 'react'
import { MAX_TITLE, SHELLS, STICKERS } from '../lib/personal'
import type { Personal, ShellId, StickerId } from '../lib/personal'
import Cassette, { Sticker } from './Cassette'

export default function TapeDesign({ name, year, progress, personal, onChange }: { name: string; year: number; progress: number; personal: Personal; onChange: (change: Partial<Personal>) => void }) {
  return <section className="tape-design" aria-labelledby="design-heading">
    <h2 id="design-heading">Make the tape yours</h2>
    <p className="fine">Your design travels in your share link and shows up in your video. The color and sticker also show in link previews.</p>
    {/* Small screens only: there the full tape is tucked into the dock, out of sight of these choices. */}
    <div className="design-preview"><Cassette name={name} year={year} progress={progress} look={personal} title={personal.title} /></div>
    <label className="title-field">Tape title (optional)<input value={personal.title} maxLength={MAX_TITLE} placeholder="Songs I finished" onChange={e => onChange({ title: e.target.value })} /></label>
    <fieldset><legend>Shell</legend><div className="choices">{(Object.keys(SHELLS) as ShellId[]).map(id => <label key={id}><input type="radio" name="shell" value={id} checked={personal.shell === id} onChange={() => onChange({ shell: id })} /><span className="swatch" style={{ '--swatch': SHELLS[id].shell } as CSSProperties} />{SHELLS[id].name}</label>)}</div></fieldset>
    <fieldset><legend>Sticker</legend><div className="choices"><label><input type="radio" name="sticker" value="none" checked={!personal.sticker} onChange={() => onChange({ sticker: null })} /><span className="swatch none" />None</label>{(Object.keys(STICKERS) as StickerId[]).map(id => <label key={id}><input type="radio" name="sticker" value={id} checked={personal.sticker === id} onChange={() => onChange({ sticker: id })} /><span className="swatch holder"><Sticker id={id} /></span>{STICKERS[id].name}</label>)}</div></fieldset>
  </section>
}
