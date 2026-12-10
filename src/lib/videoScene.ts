import type { Highlight } from './journey'
import type { Rewind } from './types'
import { PLAIN, SHELLS, STICKERS } from './personal'
import type { Look, Personal } from './personal'
import { monthWave, shortDate, sourceNames, tapeTracks, yearPosition } from './journey'
import { cardStats, coverageLabel, isLimited } from './story'

// The vertical cut of the replay. Every frame is a pure function of time, so it renders at whatever speed the
// encoder can manage and always looks the same. Text people need stays between y=180 and y=1480, clear of the
// buttons and captions that phones draw over vertical video.
export const VIDEO = { width: 1080, height: 1920, fps: 30 }
const W = VIDEO.width, M = 80, INNER = W - M * 2, DECK = 1500
const C = { cob: '#2131d6', ink: '#121212', yel: '#ffd12e', cor: '#ff5a45', mint: '#38d99a', cream: '#e7e9ec', white: '#ffffff', soft: '#dfe3ff', mute: '#4c5158' }
const SANS = "'Archivo Variable', Archivo, system-ui, sans-serif", HAND = "'Playpen Sans', system-ui, sans-serif", MONO = "'JetBrains Mono', ui-monospace, monospace"
const accent: Record<Highlight['source'], string> = { github: C.mint, substack: C.yel, youtube: C.cor }
const letter: Record<Highlight['source'], string> = { github: 'R', substack: 'P', youtube: 'V' }
const lane: Record<Highlight['source'], number> = { github: .22, substack: .44, youtube: .66 }
const LABEL = 1.9, YEAR = 3.2, END = 4.4, SWAP = .36
export const VIDEO_TIMING = { LABEL, YEAR, END }

export interface VideoArt { image: CanvasImageSource; width: number; height: number; credit?: string }
export interface VideoScene {
  personal: Personal; rewind: Rewind; tracks: Highlight[]; art: Record<string, VideoArt | null>
  wave: ReturnType<typeof monthWave>; stats: ReturnType<typeof cardStats>; trackSeconds: number; duration: number
}
export function videoScene(rewind: Rewind, selected: string[], art: VideoScene['art'] = {}, personal: Personal = PLAIN): VideoScene {
  const tracks = tapeTracks(rewind, selected)
  // Notes need time to be read, so a tape that has them plays a little slower.
  const noted = tracks.some(t => personal.notes[t.id]?.trim())
  const trackSeconds = tracks.length ? Math.min(noted ? 3 : 2.4, Math.max(noted ? 2.4 : 1.6, (noted ? 20 : 12) / tracks.length)) : 0
  return { personal, rewind, tracks, art, wave: monthWave(rewind), stats: cardStats(rewind), trackSeconds, duration: LABEL + YEAR + trackSeconds * tracks.length + END }
}
export type Moment = { part: 'label' | 'year' | 'end'; at: number } | { part: 'track'; index: number; at: number }
/** Which part of the tape is playing at `time`, and how many seconds into it. */
export function momentAt(scene: VideoScene, time: number): Moment {
  if (time < LABEL) return { part: 'label', at: Math.max(0, time) }
  if (time < LABEL + YEAR) return { part: 'year', at: time - LABEL }
  const since = time - LABEL - YEAR, index = Math.floor(since / scene.trackSeconds + 1e-9)
  if (scene.tracks.length && index < scene.tracks.length) return { part: 'track', index, at: Math.max(0, since - index * scene.trackSeconds) }
  return { part: 'end', at: since - scene.tracks.length * scene.trackSeconds }
}

type Ctx = CanvasRenderingContext2D
const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ramp = (time: number, start: number, length: number) => clamp((time - start) / length)
const out = (n: number) => 1 - (1 - n) ** 3
const back = (n: number) => 1 + 2.2 * (n - 1) ** 3 + 1.2 * (n - 1) ** 2
const mix = (a: number, b: number, n: number) => a + (b - a) * n

function font(ctx: Ctx, size: number, family = SANS, weight = 800) { ctx.font = `${weight} ${size}px ${family}` }
function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke = 0) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill()
  if (stroke) { ctx.lineWidth = stroke; ctx.strokeStyle = C.ink; ctx.stroke() }
}
function shorten(ctx: Ctx, value: string, width: number) {
  if (ctx.measureText(value).width <= width) return value
  const chars = [...value]
  while (chars.length && ctx.measureText(`${chars.join('').trimEnd()}…`).width > width) chars.pop()
  return `${chars.join('').trimEnd()}…`
}
/** Breaks allowed at spaces and after hyphens, so repo names split where a person would split them. */
const pieces = (value: string) => value.trim().replace(/\s+/g, ' ').split(/(?<= )|(?<=[^\s-]-)(?=[^\s-])/)
/** Greedy wrapping; pieces longer than the line break anywhere, and overflow ends in an ellipsis. */
function wrap(ctx: Ctx, value: string, width: number, max: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of pieces(value)) {
    const next = line + word
    if (ctx.measureText(next.trimEnd()).width <= width) { line = next; continue }
    if (line) lines.push(line.trimEnd())
    line = ''
    for (const c of word) { if (line && ctx.measureText(line + c).width > width) { lines.push(line); line = '' } line += c }
  }
  if (line.trim()) lines.push(line.trimEnd())
  return lines.length <= max ? lines : [...lines.slice(0, max - 1), shorten(ctx, lines.slice(max - 1).join(' ').replace(/([^\s-]-) /g, '$1'), width)]
}
/** The largest size, within bounds, at which the text fits in `max` lines without splitting a word. */
function fit(ctx: Ctx, value: string, width: number, max: number, sizes: number[], family = SANS, weight = 800) {
  for (const size of sizes) { font(ctx, size, family, weight); if (pieces(value).every(p => ctx.measureText(p.trimEnd()).width <= width) && wrap(ctx, value, width, max + 1).length <= max) return { size, lines: wrap(ctx, value, width, max) } }
  return { size: sizes.at(-1)!, lines: wrap(ctx, value, width, max) }
}
function drawLines(ctx: Ctx, lines: string[], x: number, y: number, height: number) { lines.forEach((line, i) => ctx.fillText(line, x, y + i * height)); return y + lines.length * height }

function drawReel(ctx: Ctx, x: number, y: number, r: number, angle: number) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle)
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = '#f1ece0'; ctx.fill(); ctx.lineWidth = r * .1; ctx.strokeStyle = C.ink; ctx.stroke()
  ctx.beginPath(); ctx.arc(0, 0, r * .74, 0, 7); ctx.fillStyle = C.ink; ctx.fill()
  ctx.fillStyle = '#f1ece0'
  for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.fillRect(-r * .1, -r * .78, r * .2, r * .46) }
  ctx.restore()
}
function drawCassette(ctx: Ctx, x: number, y: number, w: number, { name, year, progress, angle, look, title = '', inDeck = false }: { name: string; year: number; progress: number; angle: number; look: Look; title?: string; inDeck?: boolean }) {
  const h = w * .64, plain = look.shell === 'ink', { shell, tray } = SHELLS[look.shell]
  box(ctx, x, y, w, h, w * .045, plain && inDeck ? '#2c2c2c' : shell, plain ? 0 : w * .008)
  ctx.beginPath(); ctx.moveTo(x + w * .276, y + h * .82); ctx.lineTo(x + w * .724, y + h * .82); ctx.lineTo(x + w * .78, y + h); ctx.lineTo(x + w * .22, y + h); ctx.fillStyle = plain ? '#383838' : tray; ctx.fill()
  const lx = x + w * .05, ly = y + h * .07, lw = w * .9, lh = h * .64
  ctx.save(); ctx.beginPath(); ctx.roundRect(lx, ly, lw, lh, w * .025); ctx.clip()
  ctx.fillStyle = C.cream; ctx.fillRect(lx, ly, lw, lh); ctx.fillStyle = C.cor; ctx.fillRect(lx, ly + lh * .95, lw, lh * .05)
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'right'; ctx.fillStyle = C.mute; font(ctx, w * .027, MONO, 500); ctx.fillText(`${year} REWIND`, lx + lw - w * .035, ly + w * .05)
  if (title) { ctx.textAlign = 'left'; ctx.fillStyle = C.ink; font(ctx, w * .036, HAND, 600); ctx.fillText(shorten(ctx, title, lw * .66), lx + w * .035, ly + w * .054) }
  const pen = fit(ctx, name, lw * .9, 1, [.088, .078, .068, .058, .05].map(n => n * w), HAND, 600)
  const lines = pen.lines.length === 1 && !pen.lines[0].endsWith('…') ? pen : fit(ctx, name, lw * .9, 2, [w * .05, w * .042], HAND, 600)
  ctx.beginPath(); ctx.rect(lx + lw * .04, ly, lw * .92, lh); ctx.clip()
  ctx.textAlign = 'center'; ctx.fillStyle = C.ink
  drawLines(ctx, lines.lines, lx + lw / 2, ly + lh * .46 - (lines.lines.length - 1) * lines.size * .72, lines.size * 1.12)
  ctx.restore(); ctx.textAlign = 'left'
  const wx = x + w * .17, wy = y + h * .46, ww = w * .66, wh = h * .24
  ctx.save(); ctx.beginPath(); ctx.roundRect(wx, wy, ww, wh, wh / 2); ctx.fillStyle = '#171412'; ctx.fill(); ctx.save(); ctx.clip()
  const left = wx + w * .07 + wh / 2, right = wx + ww - w * .07 - wh / 2, cy = wy + wh / 2
  const wound = (amount: number) => Math.sqrt(.25 + .75 * clamp(amount)) * wh * 1.07
  for (const [cx, r] of [[left, wound(1 - progress)], [right, wound(progress)]]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = '#7d583f'; ctx.fill()
    ctx.strokeStyle = '#8f6749'; ctx.lineWidth = Math.max(1, w * .003)
    for (let ring = r - w * .01; ring > wh * .4; ring -= w * .013) { ctx.beginPath(); ctx.arc(cx, cy, ring, 0, 7); ctx.stroke() }
  }
  ctx.restore(); ctx.lineWidth = w * .006; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.restore()
  drawReel(ctx, left, cy, wh * .38, angle); drawReel(ctx, right, cy, wh * .38, angle)
  if (look.sticker) {
    const { path, fill } = STICKERS[look.sticker], shape = new Path2D(path), scale = w * .15 / 24
    ctx.save(); ctx.translate(x + w * .125, y + h * .845); ctx.rotate(-.14); ctx.scale(scale, scale); ctx.translate(-12, -12); ctx.lineJoin = 'round'
    ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; ctx.stroke(shape); ctx.fillStyle = fill; ctx.fill(shape); ctx.lineWidth = 1.5; ctx.strokeStyle = C.ink; ctx.stroke(shape); ctx.restore()
  }
}
function drawHeader(ctx: Ctx, scene: VideoScene) {
  const y = 180
  box(ctx, M, y, 64, 64, 18, C.yel, 5)
  ctx.strokeStyle = C.ink; ctx.lineWidth = 8; ctx.lineCap = ctx.lineJoin = 'round'
  ctx.beginPath(); ctx.moveTo(M + 21, y + 43); ctx.lineTo(M + 43, y + 21); ctx.moveTo(M + 26, y + 21); ctx.lineTo(M + 43, y + 21); ctx.lineTo(M + 43, y + 38); ctx.stroke()
  ctx.fillStyle = C.white; font(ctx, 42); ctx.fillText('Shipped It', M + 84, y + 47)
  const note = scene.rewind.sample ? 'SAMPLE' : isLimited(scene.rewind) ? 'PARTIAL RECAP' : ''
  if (!note) { ctx.textAlign = 'right'; ctx.fillStyle = C.soft; font(ctx, 36, SANS, 600); ctx.fillText(`${scene.rewind.year} rewind`, W - M, y + 46); ctx.textAlign = 'left'; return }
  font(ctx, 30); const width = ctx.measureText(note).width + 40
  box(ctx, W - M - width, y + 4, width, 56, 10, C.cor, 4); ctx.fillStyle = C.ink; ctx.fillText(note, W - M - width + 20, y + 43)
}
function drawWave(ctx: Ctx, scene: VideoScene, y: number, h: number, grow: number, head: number, reached: number, landed: number) {
  const rows = scene.wave.rows, slot = INNER / rows.length
  rows.forEach((row, i) => {
    const up = back(clamp(grow * 1.6 - i / rows.length * .6)), x = M + i * slot, bars = [row.commits && { v: Math.max(.04, row.commits / scene.wave.maxCommits), c: C.white }, row.published && { v: Math.max(.04, row.published / scene.wave.maxPublished * .55), c: C.yel }].filter(b => !!b)
    const bw = Math.min(40, slot * .4)
    bars.forEach((bar, n) => { const bh = Math.max(0, bar.v * h * up); if (bh > 0) box(ctx, x + slot / 2 + (n - bars.length / 2) * (bw + 3), y + h - bh, bw, bh, [8, 8, 0, 0] as unknown as number, bar.c, 4) })
    if (row.quiet) { ctx.fillStyle = 'rgba(255,255,255,.5)'; for (let t = x + slot * .12; t < x + slot * .88; t += 11) ctx.fillRect(t, y + h - 22, 4, 22) }
    ctx.fillStyle = C.soft; ctx.textAlign = 'center'; font(ctx, 25, SANS, 600); ctx.fillText(row.label.slice(0, 3), x + slot / 2, y + h + 38); ctx.textAlign = 'left'
  })
  ctx.fillStyle = C.ink; ctx.fillRect(M, y + h - 2, INNER, 5)
  const points = scene.tracks.map(t => ({ x: M + yearPosition(scene.rewind, t.date, rows.length) * INNER, y: y + lane[t.source] * h }))
  ctx.strokeStyle = C.yel; ctx.lineWidth = 6; ctx.lineCap = 'round'
  for (let i = 1; i < reached; i++) { const n = i === reached - 1 ? landed : 1, a = points[i - 1], b = points[i]; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mix(a.x, b.x, n), mix(a.y, b.y, n)); ctx.stroke() }
  if (head >= 0) box(ctx, M + head * INNER - 5, y - 18, 10, h + 18, 3, C.yel, 3)
  points.slice(0, reached).forEach((p, i) => {
    const now = i === reached - 1, size = now ? 31 * back(landed) : 21
    if (now) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0, size + 11), 0, 7); ctx.fillStyle = 'rgba(255,209,46,.35)'; ctx.fill() }
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0, size), 0, 7); ctx.fillStyle = C.yel; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke()
    ctx.fillStyle = C.ink; ctx.textAlign = 'center'; font(ctx, now ? 30 : 22, MONO, 700); ctx.fillText(String(i + 1), p.x, p.y + (now ? 11 : 8)); ctx.textAlign = 'left'
  })
}
function drawDeck(ctx: Ctx, scene: VideoScene, time: number, progress: number, seated: number, finale: number) {
  ctx.fillStyle = C.ink; ctx.fillRect(0, DECK, W, VIDEO.height - DECK)
  const bx = M, by = DECK + 50, bw = 400, bh = 270
  box(ctx, bx - 4, by - 4, bw + 8, bh + 8, 26, '#3d3d3d'); box(ctx, bx, by, bw, bh, 22, '#000')
  if (seated > 0) { ctx.save(); ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 22); ctx.clip(); drawCassette(ctx, bx + 15, by + 17 - (1 - back(seated)) * 300, bw - 30, { name: scene.rewind.displayName, year: scene.rewind.year, progress, angle: time * 2.6, look: scene.personal, inDeck: true }); ctx.restore() }
  const kx = bx + bw + 40, kw = W - M - kx
  if (finale > 0) {
    ctx.globalAlpha = finale; ctx.fillStyle = C.white; font(ctx, 54); ctx.fillText('Make your own', kx, by + 120)
    ctx.fillStyle = C.yel; const url = fit(ctx, 'shipped-it.netlify.app', kw, 1, [44, 42, 40, 38, 36]); ctx.fillText(url.lines[0], kx, by + 184); ctx.globalAlpha = 1
    return
  }
  const key = (kw - 40) / 3
  for (let i = 0; i < 3; i++) {
    const play = i === 1, down = play ? out(seated) * 12 : 0, x = kx + i * (key + 20), y = by + 78
    box(ctx, x, y + 16, key, 112, 18, '#4a4a4a'); box(ctx, x, y + down, key, 112, 18, play ? C.yel : '#2c2c2c')
    ctx.fillStyle = play ? C.ink : C.white
    const cx = x + key / 2, cy = y + down + 56, triangle = (tx: number, d: number, s: number) => { ctx.beginPath(); ctx.moveTo(tx - d * s * .8, cy - s); ctx.lineTo(tx + d * s * .8, cy); ctx.lineTo(tx - d * s * .8, cy + s); ctx.fill() }
    if (play) triangle(cx, 1, 26); else { const d = i ? 1 : -1; triangle(cx - 15, d, 18); triangle(cx + 15, d, 18) }
  }
}
/** Tracks push each other off: the outgoing one (`leave` 0–1) and the incoming one share an edge, so the screen is never empty. */
function drawTrack(ctx: Ctx, scene: VideoScene, index: number, at: number, leave = 0) {
  const item = scene.tracks[index], art = scene.art[item.id]
  ctx.save(); ctx.translate((1 - out(ramp(at, 0, SWAP)) - out(leave)) * W, 0)
  const x = M, y = 300, w = INNER, h = INNER * 9 / 16
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 34); ctx.fillStyle = art ? C.ink : accent[item.source]; ctx.fill(); ctx.clip()
  if (art) {
    const zoom = 1 + .035 * at / scene.trackSeconds, scale = Math.max(w / art.width, h / art.height) * zoom, dw = art.width * scale, dh = art.height * scale
    ctx.drawImage(art.image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
    if (art.credit) { ctx.fillStyle = 'rgba(18,18,18,.92)'; ctx.fillRect(x, y + h - 54, w, 54); ctx.fillStyle = C.yel; font(ctx, 26, SANS, 600); ctx.fillText(shorten(ctx, art.credit, w - 56), x + 28, y + h - 18) }
  } else {
    ctx.fillStyle = C.ink; const tile = fit(ctx, item.title, w - 120, 3, [92, 78, 66, 56]); ctx.textAlign = 'center'
    drawLines(ctx, tile.lines, x + w / 2, y + h / 2 - (tile.lines.length - 1) * tile.size * .52 + tile.size * .34, tile.size * 1.04); ctx.textAlign = 'left'
  }
  ctx.restore(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 34); ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.stroke()
  ctx.fillStyle = C.yel; font(ctx, 31, MONO, 700)
  const when = `${item.source === 'github' ? 'last commit ' : ''}${shortDate(item.date)}`
  ctx.fillText(`${String(index + 1).padStart(2, '0')}/${String(scene.tracks.length).padStart(2, '0')} · ${sourceNames[item.source]} · ${when}`.toUpperCase(), x, y + h + 66)
  const note = scene.personal.notes[item.id]?.trim()
  ctx.fillStyle = C.white; const title = note ? fit(ctx, item.title, w, 2, [64, 56, 48, 42]) : fit(ctx, item.title, w, 3, [80, 70, 60, 52])
  const below = drawLines(ctx, title.lines, x, y + h + 84 + title.size, title.size * 1.04) - title.size * 1.04
  if (note) { ctx.fillStyle = C.yel; const line = fit(ctx, note, w, 3, [42, 37, 33], HAND, 600); drawLines(ctx, line.lines, x, below + 24 + line.size, line.size * 1.2) }
  ctx.restore()
}
function drawEnd(ctx: Ctx, scene: VideoScene, at: number) {
  ctx.fillStyle = C.white
  const name = fit(ctx, scene.rewind.displayName, INNER, 2, [88, 76, 64, 54, 46])
  let y = drawLines(ctx, name.lines, M, 310 + name.size * .8, name.size * 1.04) + 4
  const rowHeight = Math.min(86, (1130 - y) / Math.max(1, scene.tracks.length))
  scene.tracks.forEach((t, i) => {
    const show = out(ramp(at, .1 + i * .07, .3))
    ctx.save(); ctx.globalAlpha = show; ctx.translate(0, (1 - show) * 26)
    const mid = y + rowHeight / 2
    ctx.fillStyle = C.soft; font(ctx, 28, MONO, 700); ctx.fillText(String(i + 1).padStart(2, '0'), M, mid + 10)
    box(ctx, M + 58, mid - 20, 40, 40, 11, accent[t.source], 4); ctx.fillStyle = C.ink; font(ctx, 21, MONO, 700); ctx.textAlign = 'center'; ctx.fillText(letter[t.source], M + 78, mid + 8); ctx.textAlign = 'left'
    ctx.fillStyle = C.white; font(ctx, 37, HAND, 600); ctx.fillText(shorten(ctx, t.title, INNER - 122), M + 122, mid + 13)
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(M, y + rowHeight - 1, INNER, 2); ctx.restore()
    y += rowHeight
  })
  if (!scene.tracks.length) { ctx.fillStyle = C.white; font(ctx, 42, SANS, 600); ctx.fillText('No tracks on this tape.', M, y + 60) }
  ctx.save(); ctx.globalAlpha = ramp(at, .5, .4)
  const top = 1160
  scene.stats.forEach((s, i) => {
    const x = M + (i % 2) * (INNER / 2 + 10), line = top + Math.floor(i / 2) * 112
    ctx.fillStyle = C.white; font(ctx, 62); ctx.fillText(s.value.toLocaleString('en-US'), x, line + 54)
    ctx.fillStyle = C.soft; font(ctx, 26, SANS, 600); ctx.fillText(shorten(ctx, s.label, INNER / 2 - 20), x, line + 90)
  })
  ctx.fillStyle = C.soft; font(ctx, 25, SANS, 500)
  drawLines(ctx, wrap(ctx, coverageLabel(scene.rewind), INNER, 2), M, 1424, 33)
  ctx.restore()
}

export function drawFrame(ctx: Ctx, scene: VideoScene, time: number) {
  const moment = momentAt(scene, time), { rewind } = scene
  const previous = moment.part === 'track' ? moment.index - 1 : moment.part === 'end' ? scene.tracks.length - 1 : -1
  ctx.globalAlpha = 1; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = C.cob; ctx.fillRect(0, 0, W, VIDEO.height)
  drawHeader(ctx, scene)
  const running = scene.duration - LABEL - END, progress = clamp((time - LABEL) / running)
  if (previous >= 0 && moment.at < SWAP) drawTrack(ctx, scene, previous, scene.trackSeconds + moment.at, moment.at / SWAP)
  if (moment.part === 'label') {
    const at = moment.at, drop = ramp(at, 1.3, .42)
    ctx.save(); ctx.globalAlpha = 1 - ramp(at, 1.55, .25); ctx.fillStyle = C.white; font(ctx, 118)
    drawLines(ctx, [`${rewind.year},`, 'on tape.'], M, 430, 116); ctx.restore()
    const w = 860, lift = Math.sin(ramp(at, 1, .3) * Math.PI / 2) * -40, y = 700 + lift + drop ** 3 * 1000
    ctx.save(); ctx.translate(W / 2, y + w * .32); ctx.rotate((-.03 + Math.sin(at * 5) * .018) * (1 - drop)); drawCassette(ctx, -w / 2, -w * .32, w, { name: rewind.displayName, year: rewind.year, progress: 0, angle: at * 1.6, look: scene.personal, title: scene.personal.title }); ctx.restore()
  } else if (moment.part === 'year') {
    const at = moment.at, show = out(ramp(at, 0, .35)), leave = ramp(at, YEAR - .2, .2)
    ctx.save(); ctx.globalAlpha = show * (1 - leave); ctx.translate(0, (1 - show) * 40); ctx.fillStyle = C.white
    const name = fit(ctx, rewind.displayName, INNER, 2, [96, 84, 70, 58, 46]); drawLines(ctx, name.lines, M, 320 + name.size * .8, name.size * 1.04)
    scene.stats.forEach((s, i) => {
      const roll = out(ramp(at, .15 + i * .12, .9)), x = M + (i % 2) * (INNER / 2 + 10), y = 570 + Math.floor(i / 2) * 200
      ctx.fillStyle = C.white; font(ctx, 124); ctx.fillText(Math.round(s.value * roll).toLocaleString('en-US'), x, y + 100)
      ctx.fillStyle = C.soft; font(ctx, 29, SANS, 600); ctx.fillText(shorten(ctx, s.label, INNER / 2 - 20), x, y + 144)
    })
    ctx.restore()
    if (scene.wave.hasTotals) { ctx.save(); ctx.globalAlpha = show * (1 - leave); font(ctx, 26, SANS, 600); let x = M
      for (const [color, label] of [[C.white, 'GitHub commits'], [C.yel, 'posts and videos']]) { box(ctx, x, 1000, 24, 24, 5, color, 3); ctx.fillStyle = C.soft; ctx.fillText(label, x + 36, 1021); x += 36 + ctx.measureText(label).width + 40 }
      ctx.restore() }
  } else if (moment.part === 'track') drawTrack(ctx, scene, moment.index, moment.at)
  else { ctx.save(); if (previous >= 0) ctx.translate((1 - out(ramp(moment.at, 0, SWAP))) * W, 0); drawEnd(ctx, scene, moment.at); ctx.restore() }
  if (moment.part === 'year' || moment.part === 'track') {
    const spots = scene.tracks.map(t => yearPosition(rewind, t.date, scene.wave.rows.length))
    const move = moment.part === 'track' ? out(ramp(moment.at, 0, .5)) : 0
    const head = moment.part !== 'track' ? ramp(moment.at, .5, YEAR - .8) : mix(moment.index ? spots[moment.index - 1] : 1, spots[moment.index], move)
    // The waveform keeps its place and only changes height, so the year stays readable under the tracks.
    const settle = moment.part === 'track' && !moment.index ? move : moment.part === 'track' ? 1 : 0
    const top = mix(1060, 1230, settle)
    drawWave(ctx, scene, top, 1420 - top, moment.part === 'year' ? ramp(moment.at, .1, 1) : 1, head, moment.part === 'track' ? moment.index + 1 : 0, move)
  }
  drawDeck(ctx, scene, moment.part === 'label' ? 0 : time, progress, ramp(time, 1.66, .34), moment.part === 'end' ? ramp(moment.at, .3, .4) : 0)
}
