import { yearPosition } from './journey'
import { VIDEO_TIMING } from './videoScene'
import type { VideoScene } from './videoScene'
import { BAR, beatFor, energyAt, keyClunk, lastChord, loopStep, makeDeck, pickup, stepsBetween, tapeHiss, tapeSeat, tapeSlide, trackNote } from './tapeSynth'

const RATE = 48_000
/** The video's soundtrack, rendered faster than real time and levelled so its loudest peak sits just under full scale. */
export async function renderSound(scene: VideoScene): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(scene.duration * RATE), RATE), deck = makeDeck(ctx)
  const { LABEL, YEAR } = VIDEO_TIMING, first = LABEL + YEAR, ending = first + scene.trackSeconds * scene.tracks.length
  const beat = beatFor(scene.trackSeconds), months = scene.wave.rows.length
  tapeSlide(deck, 1.36); tapeSeat(deck, 1.74)
  tapeHiss(deck, LABEL, scene.duration - .1)
  const energy = (time: number) => {
    if (time < first) return energyAt(scene.wave, (time - LABEL) / YEAR)
    const track = scene.tracks[Math.min(scene.tracks.length - 1, Math.floor((time - first) / scene.trackSeconds + 1e-6))]
    return track ? energyAt(scene.wave, yearPosition(scene.rewind, track.date, months)) : 0
  }
  // Counted back from the first track in whole beats, so the opening year and every track land on the beat.
  const lead = Math.floor((first - LABEL) / beat + .01) * beat
  pickup(deck, BAR * 4 - Math.round(lead / beat) * 4, first - lead, beat)
  for (const { step, time } of stepsBetween(first - lead, ending, first, beat)) loopStep(deck, step + BAR * 4, time, beat, energy(time))
  scene.tracks.forEach((_, i) => trackNote(deck, first + i * scene.trackSeconds, i))
  lastChord(deck, ending); keyClunk(deck, scene.duration - .3, .7)
  const buffer = await ctx.startRendering()
  let peak = 0
  for (let c = 0; c < 2; c++) for (const sample of buffer.getChannelData(c)) peak = Math.max(peak, Math.abs(sample))
  if (peak > 0) for (let c = 0; c < 2; c++) { const data = buffer.getChannelData(c), gain = .84 / peak; for (let i = 0; i < data.length; i++) data[i] *= gain }
  return buffer
}
