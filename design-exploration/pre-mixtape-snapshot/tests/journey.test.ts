import { test } from 'node:test'
import assert from 'node:assert/strict'
import { collected } from '../netlify/lib/coverage.ts'
import { allHighlights, defaultFavorites, readFavorites, journeyLink, journeyMonths, journeyFrames, videoId } from '../src/lib/journey.ts'
import { sampleRewind } from '../netlify/lib/publicRewind.ts'

test('monthly counts include every collected item while highlights span the period', () => {
  const items = Array.from({ length: 120 }, (_, i) => ({ id: `item-${i}`, title: `Item ${i}`, date: `2026-${String(Math.floor(i / 10) + 1).padStart(2, '0')}-01T00:00:00.000Z`, url: 'https://example.test' }))
  const result = collected('substack', items, true, 'public posts', 'test')
  assert.equal(result.coverage.count, 120)
  assert.equal(result.items.length, 20)
  assert.equal(Object.values(result.monthlyCounts!).reduce((a, b) => a + b, 0), 120)
  assert.equal(Object.keys(result.monthlyCounts!).length, 12)
  assert.ok(result.items.some(item => item.date.startsWith('2026-01')))
  assert.ok(result.items.some(item => item.date.startsWith('2026-12')))
})
test('curation links preserve valid selections, reject foreign IDs and respect the nine-item limit', () => {
  const rewind = sampleRewind(), selected = defaultFavorites(rewind)
  assert.ok(selected.length <= 9)
  const sources = allHighlights(rewind).filter(i => selected.includes(i.id)).map(i => i.source)
  for (const source of ['github', 'substack', 'youtube']) assert.ok(sources.includes(source as typeof sources[number]))
  const link = new URL(journeyLink('https://example.test', rewind.slug, selected))
  assert.deepEqual(readFavorites(rewind, link.search), selected)
  assert.equal(link.hash, '#journey')
  assert.deepEqual(readFavorites(rewind, '?pick=unknown&pick=javascript:alert(1)'), [])
  assert.deepEqual(readFavorites(rewind, new URL(journeyLink(link.origin, rewind.slug, [])).search), [])
  assert.equal(readFavorites(rewind, allHighlights(rewind).map(i => `pick=${encodeURIComponent(i.id)}`).join('&')).length, 9)
})
test('old snapshots do not infer complete monthly totals from a shortened highlight list', () => {
  const rewind = structuredClone(sampleRewind())
  for (const source of rewind.factSheet.sources) delete source.monthlyCounts
  assert.ok(journeyMonths(rewind).every(month => month.counts.length === 0))
  assert.ok(journeyMonths(rewind).some(month => month.items.length > 0))
  assert.equal(videoId({ id: 'x', title: 'x', date: '', url: 'https://evil.example/watch?v=abcdefghijk' }), null)
  assert.equal(videoId({ id: 'x', title: 'x', date: '', url: 'https://www.youtube.com/watch?v=abcdefghijk' }), 'abcdefghijk')
})

test('every selected item gets its own chronological moment, even within the same month', () => {
  const rewind = sampleRewind(), selected = defaultFavorites(rewind)
  const frames = journeyFrames(rewind, selected)
  assert.deepEqual(frames.flatMap(f => f.item ? [f.item.id] : []).sort(), [...selected].sort())
  assert.deepEqual(frames.map(f => f.month.key), frames.map(f => f.month.key).sort())
  assert.ok(frames.length >= journeyMonths(rewind).length)
})

test('every collected repo remains selectable beyond the summary limit and survives a shared journey link', async () => {
  const { narrativeFacts } = await import('../netlify/lib/narrativeFacts.ts')
  const items = Array.from({ length: 35 }, (_, i) => ({ id: `github:owner/repo-${i}`, title: `Repo ${i}`, date: '2026-10-01T00:00:00Z', url: `https://github.com/owner/repo-${i}` }))
  const repos = collected('github', items, true, 'public repos', 'test')
  assert.equal(repos.items.length, 20)
  assert.equal(repos.catalog?.length, 35)
  const rewind = { ...sampleRewind(), factSheet: { year: 2026, sources: [repos] } }
  const omitted = items.find(item => !repos.items.some(summary => summary.id === item.id))!
  assert.ok(allHighlights(rewind).some(item => item.id === omitted.id))
  const link = new URL(journeyLink('https://example.test', rewind.slug, [omitted.id]))
  assert.deepEqual(readFavorites(rewind, link.search), [omitted.id])
  assert.ok(journeyFrames(rewind, [omitted.id]).some(frame => frame.item?.id === omitted.id))
  assert.equal(narrativeFacts(rewind.factSheet).sources[0].catalog, undefined)
  assert.equal(repos.catalog?.length, 35, 'AI projection must not mutate the stored catalog')
})
