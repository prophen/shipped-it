import assert from 'node:assert/strict'
import test from 'node:test'
import { publicRewind } from '../netlify/lib/publicRewind.ts'
import { defaultFavorites, tapeTracks } from '../src/lib/journey.ts'
import { momentAt, videoScene } from '../src/lib/videoScene.ts'

const rewind = (await publicRewind('sample-2026'))!
test('the video plays label, year, every track in date order, then the ending', () => {
  const picks = defaultFavorites(rewind), scene = videoScene(rewind, picks)
  const seen: string[] = []
  for (let frame = 0; frame < Math.round(scene.duration * 30); frame++) {
    const moment = momentAt(scene, frame / 30), key = moment.part === 'track' ? `track ${moment.index}` : moment.part
    assert.ok(moment.at >= 0)
    if (seen.at(-1) !== key) seen.push(key)
  }
  assert.deepEqual(seen, ['label', 'year', ...picks.map((_, i) => `track ${i}`), 'end'])
  assert.deepEqual(scene.tracks, tapeTracks(rewind, picks))
})
test('video length stays postable for any tape, including an empty one', () => {
  const picks = defaultFavorites(rewind)
  for (let count = 0; count <= picks.length; count++) {
    const scene = videoScene(rewind, picks.slice(0, count))
    assert.ok(scene.duration >= 9 && scene.duration <= 30, `${count} tracks: ${scene.duration}s`)
    assert.equal(momentAt(scene, scene.duration - 0.01).part, 'end')
  }
})
