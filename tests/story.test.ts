import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { renderToStaticMarkup } from 'react-dom/server'
import { cardStats, coverageLabel, printableTitle, sourceState } from '../src/lib/story.ts'
import { defaultFavorites, journeyLink, MAX_FAVORITES, sharedPicks, tapeTracks } from '../src/lib/journey.ts'
import { ShareCard } from '../src/components/ShareCard.tsx'
import { sampleRewind, publicRewind } from '../netlify/lib/publicRewind.ts'
import { storyHtml } from '../netlify/lib/storyHtml.ts'
import { renderOg } from '../netlify/lib/og.ts'

test('the tape flow is three steps and suggested tracks are honest starting picks', () => {
  const sample = sampleRewind()
  const picks = defaultFavorites(sample)
  assert.ok(picks.length > 0 && picks.length <= MAX_FAVORITES)
  assert.deepEqual(tapeTracks(sample, [...picks].reverse()).map(t => t.date), tapeTracks(sample, picks).map(t => t.date).sort())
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
test('a rewind replaces the home page preview tags instead of adding to them', async () => {
  const home = await readFile('index.html', 'utf8'), html = storyHtml(home, sampleRewind(), 'https://example.test')
  for (const key of ['description', 'og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'twitter:card', 'twitter:image']) {
    assert.equal(home.split(`"${key}" content=`).length, 2, `home ${key}`)
    assert.equal(html.split(`"${key}" content=`).length, 2, `rewind ${key}`)
  }
  assert.ok(!html.includes('social-preview.png'))
  assert.ok(html.includes('og:site_name') && html.includes('/icon.svg'))
})
test('share composition includes real counts, sample label and coverage; OG is a 1200x630 PNG', async () => {
  const sample = sampleRewind()
  const markup = renderToStaticMarkup(ShareCard({ rewind: sample }))
  for (const text of ['SAMPLE', '960', '35', '17', 'Public sources only', 'Nikema Prophet', 'Jan 1 – Dec 9, 2026']) assert.ok(markup.includes(text))
  const png = await renderOg(sample)
  assert.deepEqual([...png.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  const buffer = Buffer.from(png)
  assert.equal(buffer.readUInt32BE(16), 1200)
  assert.equal(buffer.readUInt32BE(20), 630)
})
test('Mixtape share card stays honest for long names, sparse and failed sources', async () => {
  const sample = sampleRewind()
  assert.deepEqual(sample.factSheet.sources.map(s => sourceState(s).label), ['Checked', 'Checked', 'Checked'])
  const sparse = structuredClone(sample)
  sparse.sample = false
  sparse.displayName = 'Dr. Maximiliana Featherstonehaugh-Vanderbilt of the Very Long Name Collective'
  sparse.factSheet.sources = sparse.factSheet.sources.map(s => s.source === 'github' ? s : { ...s, status: 'error' as const })
  const markup = renderToStaticMarkup(ShareCard({ rewind: sparse }))
  assert.ok(!markup.includes('SAMPLE'))
  assert.ok(markup.includes('YouTube couldn’t be read') && markup.includes('not counted'))
  assert.ok(markup.includes('Partial recap'))
  assert.ok(!markup.includes('YouTube videos'), 'failed sources contribute no counts')
  assert.ok(!markup.includes('Checked'), 'complete sources need no badge; only exceptions are flagged')
  assert.ok(markup.includes('Dr. Maximiliana') && markup.includes('…'), 'long names are clipped, not overflowing')
  const partial = structuredClone(sample)
  partial.factSheet.sources[0].coverage.completeness = undefined
  assert.equal(sourceState(partial.factSheet.sources[0]).label, 'Partial')
  const none = structuredClone(sample)
  none.factSheet.sources = none.factSheet.sources.map(s => ({ ...s, status: 'error' as const, commits: undefined }))
  assert.ok(renderToStaticMarkup(ShareCard({ rewind: none })).includes('No public source could be read'))
  const png = Buffer.from(await renderOg(sparse))
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})
test('a link with chosen tracks previews that tape; a bare or invalid one keeps the totals', async () => {
  const sample = sampleRewind(), picks = defaultFavorites(sample).slice(0, 3), tracks = tapeTracks(sample, picks)
  const search = new URL(journeyLink('https://example.test', sample.slug, picks)).search
  assert.deepEqual(sharedPicks(sample, search), picks)
  for (const none of ['', '?pick=', '?pick=github:someone/else']) assert.deepEqual(sharedPicks(sample, none), [])
  const template = '<html><head><title>App</title></head><body></body></html>'
  const html = storyHtml(template, sample, 'https://example.test', picks)
  const meta = (name: string) => html.match(new RegExp(`"${name}" content="([^"]*)"`))?.[1].replaceAll('&amp;', '&')
  assert.deepEqual(sharedPicks(sample, new URL(meta('og:image')!).search), picks)
  assert.equal(meta('twitter:image'), meta('og:image'))
  assert.deepEqual(sharedPicks(sample, new URL(meta('og:url')!).search), picks, 'sites that re-read og:url get the same tape')
  assert.ok(meta('og:description')!.startsWith('3 tracks: ') && meta('og:description')!.includes(tracks[0].title))
  assert.ok(html.includes('rel="canonical" href="https://example.test/r/sample-2026"'))
  assert.ok(storyHtml(template, sample, 'https://example.test').includes('"og:image" content="https://example.test/og/sample-2026.png"'))
  const card = renderToStaticMarkup(ShareCard({ rewind: sample, tracks }))
  for (const text of [...tracks.map(t => t.title), '960', 'SAMPLE', 'Jan 1 – Dec 9, 2026. Public sources only']) assert.ok(card.includes(text), text)
  const chosen = await renderOg(sample, picks), totals = await renderOg(sample)
  assert.notDeepEqual(chosen, totals)
  assert.ok(chosen.length < 600_000, 'small enough for chat apps that skip large previews')
})
test('track titles the server fonts cannot draw are simplified, never shown as empty boxes', () => {
  assert.equal(printableTitle({ title: 'Touch Grass 🌱 Outdoors', source: 'youtube' }), 'Touch Grass Outdoors')
  assert.equal(printableTitle({ title: 'Crème brûlée — “naïve”', source: 'substack' }), 'Crème brûlée — “naïve”')
  assert.equal(printableTitle({ title: '日本語のタイトル v2', source: 'github' }), 'A GitHub repo')
  assert.equal(printableTitle({ title: '🚀🚀', source: 'substack' }), 'A Substack post')
})
