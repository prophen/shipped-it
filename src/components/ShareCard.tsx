import { createElement as h, type CSSProperties, type ReactNode } from 'react'
import type { Rewind, Source } from '../lib/types'
import type { Highlight } from '../lib/journey'
import { PLAIN, SHELLS, STICKERS } from '../lib/personal'
import type { Look } from '../lib/personal'
import { cardHeadline, cardStats, coveragePeriod, coverageQualifier, printableTitle, sourceState } from '../lib/story'

// One fixed-size 1200x630 composition rendered by React (in-app card) and Satori/Resvg (OG PNG).
// Mixtape theme, set like a J-card: liner notes on cool card stock (left), the labelled tape on a cobalt
// front panel (right). One accent per job: cobalt = the tape, coral = disclosures (sample, partial).
// Satori rules: every multi-child element is display:flex, only bundled fonts (see netlify/lib/og.ts),
// no remote assets, no CSS gradients/pseudo-elements. Text is sized by length so it never clips.

const C = { cream: '#e7e9ec', paper: '#ffffff', ink: '#121212', mute: '#4c5158', rule: '#c3c8cf', cob: '#2131d6', yel: '#ffd12e', cor: '#ff5a45', mint: '#38d99a', corInk: '#c4321f' }
// Archivo for the liner notes and data; Playpen Sans (a legible handwriting face) for the name on the tape, as in the app.
// Satori resolves the WOFF files in netlify/lib/og.ts; the browser resolves the same families from index.css.
const SANS = "'Archivo Variable', Archivo, system-ui, sans-serif"
const HAND = "'Playpen Sans', system-ui, sans-serif"
const SOURCE_NAME: Record<Source, string> = { github: 'GitHub', substack: 'Substack', youtube: 'YouTube' }

const row = (style: CSSProperties, ...children: ReactNode[]) => h('div', { style: { display: 'flex', ...style } }, ...children)
const col = (style: CSSProperties, ...children: ReactNode[]) => row({ flexDirection: 'column', ...style }, ...children)
const text = (style: CSSProperties, value: string) => h('span', { style }, value)

// Approximate advance widths (em) of Playpen Sans SemiBold, measured from the bundled WOFF (lowercase mostly
// 0.54–0.66, capitals ~0.76, space 0.32). Rounded up so estimates err toward a smaller size rather than clipping.
const LABEL_LINE = 268
function labelEm(value: string) {
  let em = 0
  for (const c of value) em += c === ' ' ? 0.32 : /[mwMW@]/.test(c) ? 0.98 : /[ijlI.,:;'’!|]/.test(c) ? 0.33 : /[frst()-]/.test(c) ? 0.51 : c !== c.toLowerCase() || /\d/.test(c) ? 0.8 : 0.64
  return em
}
// Greedy line breaks at spaces and after hyphens, using the estimates above; over-long words break anywhere.
function breakLines(name: string, size: number) {
  const fits = (value: string) => labelEm(value.trim()) * size <= LABEL_LINE
  const lines: string[] = []
  let line = ''
  for (const token of name.split(/(?<=[\s-])/)) {
    if (fits(line + token)) { line += token; continue }
    if (line.trim()) lines.push(line.trim())
    line = ''
    for (const c of token) { if (!fits(line + c)) { lines.push(line); line = '' } line += c }
  }
  if (line.trim()) lines.push(line.trim())
  return lines
}
// One line as large as fits (26–48px); otherwise two lines at 20–28px; the second line is clipped if needed.
function nameStyle(raw: string) {
  const name = raw.trim().replace(/\s+/g, ' ')
  const single = Math.floor(LABEL_LINE / labelEm(name))
  if (single >= 26) return { lines: [name], size: Math.min(48, single) }
  for (let size = 28; size >= 20; size -= 2) {
    const lines = breakLines(name, size)
    if (lines.length <= 2) return { lines, size }
  }
  const [first] = breakLines(name, 20)
  let second = name.slice(first.length).trim()
  while (labelEm(`${second}…`) * 20 > LABEL_LINE && second.length > 1) second = second.slice(0, -1).trimEnd()
  return { lines: [first, `${second}…`], size: 20 }
}
function headlineSize(value: string) {
  if (value.length <= 34) return 60
  if (value.length <= 60) return 50
  if (value.length <= 95) return 40
  return 30
}
const joinNames = (names: string[]) => names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

function mark() {
  return row({ width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: C.yel, border: `2px solid ${C.ink}`, borderRadius: 8, boxSizing: 'border-box' },
    h('svg', { width: 15, height: 15, viewBox: '0 0 22 22' },
      h('path', { d: 'M5 17 L17 5 M8 5 H17 V14', stroke: C.ink, strokeWidth: 3.6, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' })))
}

// A flat drawing of one specific tape: paper label, pill window, more tape wound on the left spool.
function shellSvg(look: Look) {
  const { shell, tray } = SHELLS[look.shell], sticker = look.sticker && STICKERS[look.sticker]
  const hub = (cx: number, wound: number) => [
    h('circle', { key: `w${cx}`, cx, cy: 124, r: wound, fill: '#4b3527' }),
    h('circle', { key: `h${cx}`, cx, cy: 124, r: 10, fill: '#efe7d6' }),
    h('circle', { key: `t${cx}`, cx, cy: 124, r: 6, fill: 'none', stroke: '#161616', strokeWidth: 3, strokeDasharray: '2.2 1.9' }),
  ]
  return h('svg', { width: 360, height: 228, viewBox: '0 0 360 228', style: { position: 'absolute', top: 0, left: 0 } },
    h('rect', { x: 1.5, y: 1.5, width: 357, height: 225, rx: 15, fill: shell, stroke: '#121212', strokeWidth: 3 }),
    ...[[14, 14], [346, 14], [14, 214], [346, 214]].map(([cx, cy]) => h('circle', { key: `s${cx}${cy}`, cx, cy, r: 4, fill: look.shell === 'ink' ? '#333' : '#121212' })),
    h('rect', { x: 18, y: 18, width: 324, height: 146, rx: 6, fill: C.paper }),
    h('line', { x1: 58, y1: 88, x2: 326, y2: 88, stroke: C.rule, strokeWidth: 1.5 }),
    h('rect', { x: 94, y: 100, width: 172, height: 48, rx: 24, fill: '#2b2622' }),
    ...hub(130, 21), ...hub(230, 14),
    h('path', { d: 'M78 228 L96 184 L264 184 L282 228 Z', fill: tray }),
    h('circle', { cx: 130, cy: 208, r: 5, fill: '#0c0c0c' }), h('circle', { cx: 230, cy: 208, r: 5, fill: '#0c0c0c' }),
    ...(sticker ? [h('path', { key: 'die', d: sticker.path, transform: 'translate(18 160) rotate(-8 24 24) scale(2.1)', fill: '#fff', stroke: '#fff', strokeWidth: 5, strokeLinejoin: 'round' }), h('path', { key: 'art', d: sticker.path, transform: 'translate(18 160) rotate(-8 24 24) scale(2.1)', fill: sticker.fill, stroke: '#121212', strokeWidth: 1.5, strokeLinejoin: 'round' })] : []))
}

function cassette(rewind: Rewind, look: Look) {
  const name = nameStyle(rewind.displayName)
  return row({ position: 'relative', width: 360, height: 228, transform: 'rotate(-2deg)' },
    shellSvg(look),
    // printed side letter + handwritten name sitting on the label's ruled line
    row({ position: 'absolute', top: 20, left: 30, width: 306, height: 68, alignItems: 'flex-end' },
      text({ fontFamily: SANS, fontWeight: 800, fontSize: 22, lineHeight: 1, color: C.ink, width: 28, paddingBottom: 6 }, 'A'),
      col({ flex: 1, fontFamily: HAND, fontWeight: 600, fontSize: name.size, lineHeight: name.lines.length > 1 ? 1.1 : 1, color: C.ink, paddingBottom: name.lines.length > 1 ? 6 : 4, overflow: 'hidden', whiteSpace: 'nowrap' },
        ...name.lines.map(line => text({}, line)))),
    ...(rewind.sample ? [row({ position: 'absolute', bottom: 14, right: -16, padding: '5px 11px 4px', backgroundColor: C.cor, color: C.ink, fontFamily: SANS, fontWeight: 800, fontSize: 17, letterSpacing: 1.6, transform: 'rotate(-5deg)' }, 'SAMPLE')] : []))
}

type Line = { value: string; label: string; note?: string }
function ledgerLines(rewind: Rewind): Line[] {
  const stats = cardStats(rewind)
  return rewind.factSheet.sources.slice(0, 3).flatMap(s => {
    if (s.status !== 'ok') return [{ value: '—', label: `${SOURCE_NAME[s.source]} couldn’t be read`, note: 'not counted' }]
    const state = sourceState(s)
    const sourceNote = state.label === 'Checked' ? undefined : state.label === 'Imported' ? 'from archive' : 'partial'
    return stats.filter(stat => stat.source === s.source).map((stat, i) => ({
      value: stat.value.toLocaleString('en-US'), label: stat.label,
      note: i === 0 ? sourceNote : s.commits?.truncated ? 'partial count' : undefined,
    }))
  }).slice(0, 4)
}

function ledger(rewind: Rewind) {
  const lines = ledgerLines(rewind)
  const valueSize = Math.max(...lines.map(l => l.value.length)) > 6 ? 38 : 44
  if (!lines.length) return row({})
  return col({ borderTop: `2px solid ${C.ink}`, paddingTop: 16 }, ...lines.map((l, i) =>
    row({ height: lines.length > 3 ? 54 : 62, alignItems: 'center', borderTop: i ? `1px solid ${C.rule}` : 'none' },
      text({ width: 146, paddingRight: 22, textAlign: 'right', fontFamily: SANS, fontWeight: 800, fontSize: valueSize, lineHeight: 1, letterSpacing: -1.2, color: l.value === '—' ? C.mute : C.ink }, l.value),
      text({ flex: 1, fontFamily: SANS, fontWeight: 600, fontSize: 21, color: l.value === '—' ? C.mute : C.ink }, l.label),
      ...(l.note ? [text({ fontFamily: SANS, fontWeight: 600, fontSize: 16, color: C.corInk }, l.note)] : []))))
}

const SOURCE_MARK: Record<Source, { letter: string; color: string }> = { github: { letter: 'R', color: C.mint }, substack: { letter: 'P', color: C.yel }, youtube: { letter: 'V', color: C.cor } }
const SHORT_STAT: Record<string, string> = { 'public repos with commits': 'repos', 'Substack posts': 'posts', 'YouTube videos': 'videos', 'commits to default branches': 'commits' }
/** Liner notes for a tape somebody picked: the tracks first, the year's totals in one line underneath. */
function trackNotes(rewind: Rewind, tracks: Highlight[]) {
  const few = tracks.length <= 4, height = few ? Math.min(88, Math.floor(272 / tracks.length)) : Math.min(62, Math.floor(398 / tracks.length)), size = Math.min(few ? 40 : 34, Math.round(height * 0.56)), headline = cardHeadline(rewind)
  return [
    ...(few ? [col({ marginTop: 28, maxHeight: 92, overflow: 'hidden' }, text({ fontWeight: 800, fontSize: headline.length <= 34 ? 52 : headline.length <= 60 ? 40 : 28, lineHeight: 1.08, letterSpacing: -0.8 }, headline))] : []),
    col({ marginTop: few ? 24 : 20, borderTop: `2px solid ${C.ink}` }, ...tracks.map((t, i) =>
      row({ height, alignItems: 'center', borderBottom: `1px solid ${C.rule}` },
        text({ width: 44, fontFamily: SANS, fontWeight: 800, fontSize: 19, color: C.mute }, String(i + 1).padStart(2, '0')),
        row({ width: 27, height: 27, marginRight: 15, flexShrink: 0, boxSizing: 'border-box', alignItems: 'center', justifyContent: 'center', backgroundColor: SOURCE_MARK[t.source].color, border: `2px solid ${C.ink}`, borderRadius: 8, fontWeight: 800, fontSize: 14, lineHeight: 1 }, SOURCE_MARK[t.source].letter),
        h('div', { style: { display: 'block', width: 576, fontFamily: HAND, fontWeight: 600, fontSize: size, lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, printableTitle(t))))),
    row({ marginTop: 'auto', alignItems: 'baseline' }, ...cardStats(rewind).map(s => row({ alignItems: 'baseline', marginRight: 24 },
      text({ fontWeight: 800, fontSize: 27, letterSpacing: -0.6, marginRight: 7 }, s.value.toLocaleString('en-US')), text({ fontWeight: 600, fontSize: 19, color: C.mute }, SHORT_STAT[s.label] ?? s.label)))),
  ]
}

/** With `tracks`, the card shows that tape. Without, it shows the year's totals. */
export function ShareCard({ rewind, tracks = [], look = PLAIN }: { rewind: Rewind; tracks?: Highlight[]; look?: Look }) {
  const headline = cardHeadline(rewind)
  const read = rewind.factSheet.sources.filter(s => s.status === 'ok').map(s => SOURCE_NAME[s.source])
  const period = coveragePeriod(rewind)
  const scope = read.length ? `From ${joinNames(read)}${period ? `, ${period}` : ''}` : 'No public source could be read for this recap.'
  return row({ boxSizing: 'border-box', width: 1200, height: 630, backgroundColor: C.cream, color: C.ink, fontFamily: SANS, overflow: 'hidden' },
    // liner notes
    col({ position: 'relative', width: 770, padding: '40px 52px 34px 56px', boxSizing: 'border-box' },
      row({ alignItems: 'center', gap: 11 }, mark(),
        text({ fontWeight: 800, fontSize: 22, letterSpacing: -0.4 }, 'Shipped It'),
        text({ fontWeight: 600, fontSize: 22, color: C.mute }, `${rewind.year} rewind`)),
      ...(tracks.length ? trackNotes(rewind, tracks) : [col({ marginTop: 30, maxHeight: 150, overflow: 'hidden', maxWidth: headline.length <= 28 ? 500 : 662 },
        text({ fontWeight: 800, fontSize: headlineSize(headline), lineHeight: 1.04, letterSpacing: -0.022 * headlineSize(headline) }, headline)),
      text({ marginTop: 14, fontWeight: 600, fontSize: 20, lineHeight: 1.2, color: C.mute }, scope),
      // Balance the visible whitespace around the rule, accounting for the first stat row's inset.
      col({ marginTop: 24 }, ledger(rewind))]),
      text({ marginTop: tracks.length ? 8 : 'auto', fontWeight: 600, fontSize: 15, color: C.mute }, tracks.length && period ? `${period}. ${coverageQualifier(rewind)}` : coverageQualifier(rewind))),
    // the tape, on the J-card's front panel
    col({ flex: 1, backgroundColor: C.cob, alignItems: 'center', justifyContent: 'center', padding: '0 0 34px', boxSizing: 'border-box' },
      row({ marginTop: 'auto' }, cassette(rewind, look)),
      text({ marginTop: 'auto', fontWeight: 600, fontSize: 17, color: '#e4e7ff' }, 'Make your own at shipped-it.netlify.app')),
  )
}
