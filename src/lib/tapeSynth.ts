import type { monthWave } from './journey'

// Every sound is synthesised here, so there is nothing to license or download. The same functions play live and
// render the video's soundtrack: they only schedule onto whichever audio context they are given.
type Wave = ReturnType<typeof monthWave>
export interface Deck { ctx: BaseAudioContext; out: AudioNode; noise: AudioBuffer }
export const BAR = 16 // sixteenth notes

/** How busy the year was at a point along it (0–1), relative to its own busiest month. */
export function energyAt(wave: Wave, position: number): number {
  const row = wave.rows[Math.min(wave.rows.length - 1, Math.max(0, Math.floor(position * wave.rows.length)))]
  return row ? Math.max(row.commits / wave.maxCommits, row.published / wave.maxPublished) : 0
}
/** A beat length near 80 bpm that divides a track evenly, so every track lands on a beat. */
export function beatFor(trackSeconds: number): number {
  return trackSeconds > 0 ? trackSeconds / Math.max(1, Math.round(trackSeconds / .74)) : .74
}
/** Sixteenth notes from `from` to `to`, numbered so that step 0, a bar line, falls exactly on `downbeat`. */
export function stepsBetween(from: number, to: number, downbeat: number, beat: number): { step: number; time: number }[] {
  const length = beat / 4, steps: { step: number; time: number }[] = []
  for (let step = Math.ceil((from - downbeat) / length - 1e-6) + 0; downbeat + step * length < to - 1e-6; step++) steps.push({ step, time: downbeat + step * length })
  return steps
}

export function makeDeck(ctx: BaseAudioContext, destination: AudioNode = ctx.destination): Deck {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), data = noise.getChannelData(0)
  let seed = 2026
  for (let i = 0; i < data.length; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; data[i] = seed / 2 ** 31 - 1 }
  const out = ctx.createGain(), press = ctx.createDynamicsCompressor()
  press.threshold.value = -20; press.ratio.value = 4; press.attack.value = .008; press.release.value = .2
  out.connect(press).connect(destination)
  return { ctx, out, noise }
}
function envelope(deck: Deck, time: number, peak: number, attack: number, decay: number, to: AudioNode = deck.out) {
  const gain = deck.ctx.createGain()
  gain.gain.setValueAtTime(0.0001, time); gain.gain.linearRampToValueAtTime(peak, time + attack); gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay)
  gain.connect(to); return gain
}
function hit(deck: Deck, time: number, type: BiquadFilterType, frequency: number, q: number, peak: number, decay: number, attack = .001, to?: AudioNode) {
  const source = deck.ctx.createBufferSource(), filter = deck.ctx.createBiquadFilter()
  source.buffer = deck.noise; source.loop = true; filter.type = type; filter.frequency.setValueAtTime(frequency, time); filter.Q.value = q
  source.connect(filter).connect(envelope(deck, time, peak, attack, decay, to)); source.start(time, (time * 7.13) % 1.5); source.stop(time + attack + decay + .02)
  return filter
}
function tone(deck: Deck, time: number, type: OscillatorType, from: number, to: number, peak: number, decay: number, attack = .002, out?: AudioNode) {
  const osc = deck.ctx.createOscillator(); osc.type = type
  osc.frequency.setValueAtTime(from, time); if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, time + Math.min(.12, decay))
  osc.connect(envelope(deck, time, peak, attack, decay, out)); osc.start(time); osc.stop(time + attack + decay + .02)
  return osc
}

// --- the machine ---
/** A deck key going down: plastic tick, then the mechanism. */
export function keyClunk(deck: Deck, time: number, level = 1) {
  hit(deck, time, 'bandpass', 2600, 1.2, .3 * level, .025)
  tone(deck, time + .012, 'sine', 150, 62, .5 * level, .11); hit(deck, time + .014, 'lowpass', 700, .7, .5 * level, .07)
  hit(deck, time + .055, 'bandpass', 1500, 2, .12 * level, .03)
}
export function tapeSlide(deck: Deck, time: number) {
  const filter = hit(deck, time, 'bandpass', 900, .8, .12, .22, .16); filter.frequency.linearRampToValueAtTime(2600, time + .36)
}
/** The cassette seating: two knocks a moment apart. */
export function tapeSeat(deck: Deck, time: number) { keyClunk(deck, time, .8); keyClunk(deck, time + .13, 1.1) }
export function tapeDrop(deck: Deck, time: number) { hit(deck, time, 'bandpass', 1900, 1.5, .22, .03); tone(deck, time, 'triangle', 320, 180, .2, .07) }
/** Tape chatter while winding back: babble that rises in pitch, fluttering like fast speech. */
export function rewindChatter(deck: Deck, time: number, seconds: number, to: AudioNode = deck.out) {
  const { ctx } = deck, body = ctx.createGain()
  body.gain.setValueAtTime(0.0001, time); body.gain.linearRampToValueAtTime(.5, time + .12); body.gain.setValueAtTime(.5, time + seconds - .16); body.gain.linearRampToValueAtTime(0.0001, time + seconds); body.connect(to)
  const whirr = ctx.createBufferSource(), band = ctx.createBiquadFilter(), whirrGain = ctx.createGain()
  whirr.buffer = deck.noise; whirr.loop = true; band.type = 'bandpass'; band.Q.value = 1.4; whirrGain.gain.value = .22
  band.frequency.setValueAtTime(700, time); band.frequency.exponentialRampToValueAtTime(3200, time + seconds)
  whirr.connect(band).connect(whirrGain).connect(body); whirr.start(time); whirr.stop(time + seconds)
  for (let at = 0, i = 0; at < seconds - .06; i++) {
    const pitch = [620, 910, 740, 1180, 560, 1020, 830][i % 7] * (1 + .8 * at / seconds), length = .035 + (i * 7 % 5) * .006
    tone(deck, time + at, 'sawtooth', pitch, pitch * (i % 2 ? 1.25 : .8), .05, length, .006, body); at += length + .012
  }
}

// --- the music ---
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
// Dm9, G13, Cmaj9, Am7
const CHORDS = [[53, 57, 60, 64], [53, 57, 59, 64], [52, 55, 59, 62], [55, 57, 60, 64]], BASS = [38, 43, 36, 45]
const PLUCKS = [76, 79, 81, 84, 79, 76, 74, 79, 84]
/** A held note: falls away gently, then lets go, instead of dying like a pluck. */
function held(deck: Deck, time: number, type: OscillatorType, frequency: number, peak: number, length: number, to: AudioNode = deck.out) {
  const osc = deck.ctx.createOscillator(), gain = deck.ctx.createGain(); osc.type = type; osc.frequency.value = frequency
  gain.gain.setValueAtTime(0, time); gain.gain.linearRampToValueAtTime(peak, time + .025); gain.gain.setTargetAtTime(peak * .35, time + .03, length * .45); gain.gain.setTargetAtTime(0, time + length, .07)
  osc.connect(gain).connect(to); osc.start(time); osc.stop(time + length + .5); return osc
}
/** Soft keys with the slow pitch drift of a worn tape. */
function keys(deck: Deck, time: number, notes: number[], length: number, peak: number, bright: number) {
  const { ctx } = deck, filter = ctx.createBiquadFilter(), drift = ctx.createOscillator(), depth = ctx.createGain()
  filter.type = 'lowpass'; filter.frequency.setValueAtTime(700 + 1500 * bright, time); filter.frequency.exponentialRampToValueAtTime(500 + 500 * bright, time + length); filter.connect(deck.out)
  drift.frequency.value = .8; depth.gain.value = 9; drift.connect(depth); drift.start(time); drift.stop(time + length + .5)
  for (const note of notes) for (const [type, cents, share] of [['triangle', -5, 1], ['sine', 6, .8]] as const) {
    const osc = held(deck, time, type, hz(note), peak * share, length, filter); osc.detune.value = cents; depth.connect(osc.detune)
  }
}
/** A bell-like note as each track starts. All of them belong to the key, so a tape plays its own small melody. */
export function trackNote(deck: Deck, time: number, index: number) {
  const note = hz(PLUCKS[index % PLUCKS.length])
  tone(deck, time, 'sine', note, note, .13, .9, .004); tone(deck, time, 'sine', note * 2.01, note * 2.01, .035, .3, .002)
}
/** Keys to open on when the music starts partway through a bar. */
export function pickup(deck: Deck, step: number, time: number, beat: number) {
  const at = ((step % BAR) + BAR) % BAR, bar = ((Math.floor(step / BAR) % CHORDS.length) + CHORDS.length) % CHORDS.length
  if (at) keys(deck, time, CHORDS[bar], beat / 4 * (BAR - at) * .95, .05, .1)
}
/** One sixteenth of the loop. Quiet months keep only the keys; drums, bass and sparkle join as energy rises. */
export function loopStep(deck: Deck, step: number, time: number, beat: number, energy: number) {
  const at = ((step % BAR) + BAR) % BAR, bar = ((Math.floor(step / BAR) % CHORDS.length) + CHORDS.length) % CHORDS.length
  const when = time + (at % 2 ? beat / 4 * .16 : 0)
  if (at === 0) keys(deck, when, CHORDS[bar], beat * 3.8, .062, energy)
  if (at === 10 && energy > .1) keys(deck, when, CHORDS[bar].slice(1), beat * 1.2, .03, energy)
  if (energy > .02 && (at === 0 || at === 8 || (at === 7 && energy > .5))) tone(deck, when, 'sine', 120, 46, at === 7 ? .24 : .4, .24)
  if (energy > .15 && (at === 4 || at === 12)) { hit(deck, when, 'bandpass', 1900, .6, .42, .16); tone(deck, when, 'triangle', 210, 150, .14, .08) }
  if (energy > .25 && at % 2 === 0) hit(deck, when, 'highpass', 7500, .5, at % 4 === 2 ? .2 : .11, .045)
  if (energy > .65 && at % 4 === 3) hit(deck, when, 'highpass', 8500, .5, .09, .025)
  const bass = hz(BASS[bar])
  if (at === 0 || (energy > .25 && at === 6) || (energy > .6 && at === 11)) held(deck, when, 'triangle', at === 11 ? bass * 1.5 : bass, .2, beat * (at ? .55 : 1.3))
  if (energy > .75 && (at === 2 || at === 5 || at === 13)) { const n = hz(CHORDS[bar][at % 4] + 12); tone(deck, when, 'sine', n, n, .035, .4, .004) }
}
export function lastChord(deck: Deck, time: number) {
  keys(deck, time, [48, 52, 55, 59, 62], 3, .065, .5); held(deck, time, 'triangle', hz(36), .2, 2.6)
  trackNote(deck, time + .1, 3)
}
/** Returns the gain so the caller can fade the hiss with the music. */
export function tapeHiss(deck: Deck, time: number, stop?: number): { gain: GainNode; source: AudioBufferSourceNode } {
  const source = deck.ctx.createBufferSource(), high = deck.ctx.createBiquadFilter(), low = deck.ctx.createBiquadFilter(), gain = deck.ctx.createGain()
  source.buffer = deck.noise; source.loop = true; high.type = 'highpass'; high.frequency.value = 1800; low.type = 'lowpass'; low.frequency.value = 9000
  gain.gain.setValueAtTime(0, time); gain.gain.linearRampToValueAtTime(.014, time + .3)
  source.connect(high).connect(low).connect(gain).connect(deck.out); source.start(time)
  if (stop !== undefined) { gain.gain.setValueAtTime(.014, stop - .4); gain.gain.linearRampToValueAtTime(0, stop); source.stop(stop) }
  return { gain, source }
}
