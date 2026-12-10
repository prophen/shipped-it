import { keyClunk, lastChord, loopStep, makeDeck, pickup, rewindChatter, stepsBetween, tapeDrop, tapeHiss, tapeSeat, tapeSlide, trackNote } from './tapeSynth'
import type { Deck } from './tapeSynth'

// Live sound. Off until the visitor turns it on; no audio context exists before that. Their choice is remembered
// in this browser only, and playback still never starts without a click.
const KEY = 'shipped-it-sound'
let on = (() => { try { return window.localStorage.getItem(KEY) === 'on' } catch { return false } })()
let deck: Deck | undefined, context: AudioContext | undefined
let loop: { timer: ReturnType<typeof setInterval>; music: GainNode; hiss: AudioBufferSourceNode } | undefined
let winding: GainNode | undefined

export const soundAvailable = () => typeof AudioContext !== 'undefined'
export const soundOn = () => on && soundAvailable()
/** Safe to call from any click; browsers only allow audio to begin inside one. */
function ready(): Deck | undefined {
  if (!soundOn()) return
  try {
    context ??= new AudioContext()
    if (context.state !== 'running') void context.resume().catch(() => {})
    return deck ??= makeDeck(context)
  } catch { return }
}
export function setSound(next: boolean) {
  on = next
  try { window.localStorage.setItem(KEY, next ? 'on' : 'off') } catch { /* The choice just lasts for this visit. */ }
  if (next) play(d => keyClunk(d, d.ctx.currentTime + .01)); else { stopMusic(.05); hush() }
}
function play(effect: (deck: Deck) => void) { const d = ready(); if (d) effect(d) }
const soon = (d: Deck, after = 0) => d.ctx.currentTime + .01 + after
export const sounds = {
  /** Call on the click that begins a delayed sound, so the browser has permission by the time it plays. */
  prepare: () => void ready(),
  key: () => play(d => keyClunk(d, soon(d), .8)),
  drop: () => play(d => tapeDrop(d, soon(d))),
  insert: () => play(d => { tapeSlide(d, soon(d, .1)); tapeSeat(d, soon(d, .5)) }),
  rewind: (seconds: number) => play(d => { hush(); winding = d.ctx.createGain(); winding.connect(d.out); keyClunk(d, soon(d)); rewindChatter(d, soon(d, .08), seconds - .16, winding); keyClunk({ ...d, out: winding }, soon(d, seconds - .06)) }),
  track: (index: number) => play(d => trackNote(d, soon(d), index)),
  finish: () => play(d => lastChord(d, soon(d))),
}
/** Cut off a rewind that was interrupted by choosing a chapter. */
export function hush() { if (winding && context) { winding.gain.setTargetAtTime(0, context.currentTime, .02); winding = undefined } }

/** `untilDownbeat`: seconds until the next moment that should land on a bar line. `energy` is read as the music is written. */
export function startMusic(beat: number, untilDownbeat: number, energy: () => number) {
  stopMusic(.05)
  const d = ready(); if (!d || !context) return
  const ctx = context, music = ctx.createGain(); music.connect(d.out)
  const bus: Deck = { ...d, out: music }, start = ctx.currentTime + .05, downbeat = ctx.currentTime + untilDownbeat
  let written = start
  const [opening] = stepsBetween(start, start + beat, downbeat, beat)
  if (opening) pickup(bus, opening.step, opening.time, beat)
  const write = () => {
    const until = ctx.currentTime + .35
    // After a stall, skip what was missed instead of playing it all at once.
    for (const { step, time } of stepsBetween(Math.max(written, ctx.currentTime), until, downbeat, beat)) loopStep(bus, step, time, beat, energy())
    written = Math.max(written, until)
  }
  const { source } = tapeHiss(bus, start)
  write(); loop = { timer: setInterval(write, 100), music, hiss: source }
}
export function stopMusic(fade = .12) {
  if (!loop || !context) return
  const { timer, music, hiss } = loop; loop = undefined
  clearInterval(timer); music.gain.setTargetAtTime(0, context.currentTime, fade / 3); hiss.stop(context.currentTime + fade + .1)
  setTimeout(() => music.disconnect(), (fade + .3) * 1000)
}
