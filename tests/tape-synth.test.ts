import assert from 'node:assert/strict'
import test from 'node:test'
import { beatFor, energyAt, stepsBetween } from '../src/lib/tapeSynth.ts'
import { monthWave } from '../src/lib/journey.ts'
import { publicRewind } from '../netlify/lib/publicRewind.ts'

test('every track starts on a beat at a comfortable tempo, whatever its length', () => {
  for (const seconds of [1.6, 1.71, 2, 2.2, 2.4, 2.889, 3.2]) {
    const beat = beatFor(seconds), beats = seconds / beat
    assert.ok(Math.abs(beats - Math.round(beats)) < 1e-9)
    assert.ok(60 / beat >= 55 && 60 / beat <= 105, `${seconds}s: ${60 / beat} bpm`)
  }
  assert.ok(beatFor(0) > 0)
})
test('consecutive windows write each step exactly once and keep the bar on the downbeat', () => {
  const beat = .8, downbeat = 5.1, all = stepsBetween(1.9, 8, downbeat, beat)
  const pieces = []
  for (let t = 1.9; t < 8 - 1e-9; t += .1) pieces.push(...stepsBetween(t, Math.min(8, t + .1), downbeat, beat))
  assert.deepEqual(pieces.map(s => s.step), all.map(s => s.step))
  assert.ok(Math.abs(all.find(s => s.step === 0)!.time - downbeat) < 1e-9)
})
test('music energy follows the public record: busiest month is full, months without activity are zero', async () => {
  const wave = monthWave((await publicRewind('sample-2026'))!), middle = (i: number) => (i + .5) / wave.rows.length
  wave.rows.forEach((row, i) => {
    const energy = energyAt(wave, middle(i))
    assert.ok(energy >= 0 && energy <= 1)
    if (row.quiet) assert.equal(energy, 0)
    if (row.commits === wave.maxCommits) assert.equal(energy, 1)
  })
  assert.doesNotThrow(() => [energyAt(wave, -1), energyAt(wave, 1), energyAt(wave, 9)])
})
