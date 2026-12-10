import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { storyScreens, cardStats, coverageLabel } from '../src/lib/story.ts'
import { ShareCard } from '../src/components/ShareCard.tsx'
import { sampleRewind, publicRewind } from '../netlify/lib/publicRewind.ts'
import { storyHtml } from '../netlify/lib/storyHtml.ts'
import { renderOg } from '../netlify/lib/og.ts'

test('sample has four stories plus a card; one-source rewind has three stories plus a card', () => {
  const sample = sampleRewind()
  assert.equal(storyScreens(sample).length, 5)
  assert.equal(storyScreens(sample).at(-1)?.kind, 'card')
  const single = { ...sample, factSheet: { ...sample.factSheet, sources: sample.factSheet.sources.slice(0, 1) } }
  assert.equal(storyScreens(single).length, 4)
  assert.equal(storyScreens(single)[2].kind, 'coverage')
})
test('sample is available without database or generation and has honest coverage', async () => {
  const sample = await publicRewind('sample-2026')
  assert.ok(sample?.sample)
  assert.deepEqual(cardStats(sample!).map(s => s.value), [35, 6, 17, 960])
  const partial = structuredClone(sample!)
  partial.factSheet.sources[0].coverage.completeness = 'partial'
  assert.match(coverageLabel(partial), /Partial/)
  assert.equal(await publicRewind('../../anything'), null)
})
test('HTML unfurl metadata is present without JavaScript and escapes supplied names', () => {
  const sample = sampleRewind()
  sample.displayName = '"><script>alert(1)</script>'
  const html = storyHtml('<html><head><title>App</title></head><body></body></html>', sample, 'https://example.test')
  assert.ok(!html.includes('<script>alert(1)</script>'))
  assert.ok(html.includes('https://example.test/og/sample-2026.png'))
  assert.ok(html.includes('summary_large_image'))
  assert.ok(html.includes('&lt;script&gt;'))
})
test('share composition includes real counts, sample label and coverage; OG is a 1200x630 PNG', async () => {
  const sample = sampleRewind()
  const markup = renderToStaticMarkup(ShareCard({ rewind: sample }))
  for (const text of ['SAMPLE', '960', '35', '17', 'Public sources', 'Nikema Prophet']) assert.ok(markup.includes(text))
  const png = await renderOg(sample)
  assert.deepEqual([...png.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  const buffer = Buffer.from(png)
  assert.equal(buffer.readUInt32BE(16), 1200)
  assert.equal(buffer.readUInt32BE(20), 630)
})
