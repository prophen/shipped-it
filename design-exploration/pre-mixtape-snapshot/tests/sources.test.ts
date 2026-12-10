import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { parseInput } from '../netlify/lib/input.ts'
import { substack } from '../netlify/lib/sources/substack.ts'
import { youtube } from '../netlify/lib/sources/youtube.ts'
import { github } from '../netlify/lib/sources/github.ts'
import { buildFactSheet } from '../netlify/lib/factSheet.ts'
import { fallback } from '../netlify/lib/fallback.ts'
import { createGenerateHandler } from '../netlify/functions/generate.ts'
const generate = createGenerateHandler({ consumeGenerationLimit: async () => true, findReusableRewind: async () => null, acquireGeneration: async () => 'test-lease', readSourceCache: async () => null, releaseGeneration: async () => {} })
import { fingerprint } from '../netlify/lib/db.ts'
const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })
const signal = () => AbortSignal.timeout(1000)

test('normalizes equivalent profile inputs and fingerprints', () => {
  const a = parseInput({ github: 'https://github.com/Prophen/', substack: 'nikema.substack.com/feed', youtube: 'https://www.youtube.com/@nikemaprophet' })
  const b = parseInput({ github: 'prophen', substack: 'https://nikema.substack.com', youtube: '@nikemaprophet' })
  assert.deepEqual(a, b)
  assert.equal(fingerprint(a.sources, 2026), fingerprint(b.sources, 2026))
})
test('rejects arbitrary hosts, credentials, ports, paths, empty and malformed input', () => {
  for (const input of [{}, { github: 'https://127.0.0.1' }, { github: 'https://github.com/prophen/repo' }, { substack: 'https://nikema.substack.com.evil.test' }, { substack: 'https://user:pass@nikema.substack.com' }, { substack: 'https://nikema.substack.com:8080' }, { youtube: 'https://youtube.com/watch?v=123' }, { youtube: 'https://youtube.com.evil.test/@nikema' }, { github: 42 }, { github: 'prophen', year: 2025 }]) assert.throws(() => parseInput(input))
})
test('RSS filters year, deduplicates, rejects hostile links, and exposes coverage', async () => {
  globalThis.fetch = async (_url, options) => {
    assert.equal(options?.redirect, 'error')
    return new Response(`<rss><channel><item><title>New post</title><pubDate>2026-06-03</pubDate><link>https://nikema.substack.com/p/new</link></item><item><title>Old</title><pubDate>2025-12-30</pubDate><link>https://nikema.substack.com/p/old</link></item><item><title>Duplicate</title><pubDate>2026-06-03</pubDate><link>https://nikema.substack.com/p/new</link></item><item><title>Bad link</title><pubDate>2026-06-03</pubDate><link>http://localhost/admin</link></item></channel></rss>`)
  }
  const result = await substack('https://nikema.substack.com', signal())
  assert.equal(result.coverage.count, 1)
  assert.equal(result.coverage.oldest, '2026-06-03T00:00:00.000Z')
  assert.equal(result.coverage.truncated, true)
})
test('Atom handles a singleton entry and constructs safe video URLs', async () => {
  globalThis.fetch = async () => new Response('<feed><entry><title>A video</title><published>2026-07-04T10:00:00Z</published><yt:videoId>abcdefghijk</yt:videoId></entry></feed>')
  const result = await youtube('UCLl84JDMxsQx0yqSBsKE78Q', signal())
  assert.equal(result.items[0].url, 'https://www.youtube.com/watch?v=abcdefghijk')
  assert.equal(result.coverage.count, 1)
})
test('GitHub excludes forks/private/other years and preserves repos when commit requests fail', async () => {
  globalThis.fetch = async url => {
    const path = String(url)
    if (path.includes('/commits?')) return new Response('', { status: 403 })
    if (path.includes('/repos?')) return Response.json([
      { name: 'real', fork: false, private: false, pushed_at: '2026-07-01' },
      { name: 'fork', fork: true, private: false, pushed_at: '2026-07-01' },
      { name: 'private', fork: false, private: true, pushed_at: '2026-07-01' },
      { name: 'old', fork: false, private: false, pushed_at: '2025-07-01' },
    ])
    return Response.json({ login: 'prophen' })
  }
  const result = await github('prophen', signal())
  assert.equal(result.coverage.count, 0)
  assert.equal(result.commits?.reposFailed, 1)
  const narrative = fallback({ year: 2026, sources: [result] })
  assert.equal(narrative.stats.length, 1, 'unknown commits must not appear as zero activity')
})
test('partial failure retains successful sources and marks missing data', async () => {
  globalThis.fetch = async url => {
    if (String(url).includes('substack')) return new Response('<rss><channel><title>Empty but valid</title></channel></rss>')
    throw new Error('Unavailable')
  }
  const facts = await buildFactSheet(parseInput({ github: 'prophen', substack: 'nikema.substack.com' }))
  assert.equal(facts.sources[0].status, 'error')
  assert.equal(facts.sources[1].status, 'ok')
  assert.equal(fallback(facts).stats.length, 1)
})
test('malformed XML and entity declarations fail closed', async () => {
  for (const xml of ['<rss>', '<!DOCTYPE rss [<!ENTITY secret SYSTEM "file:///etc/passwd">]><rss><channel/></rss>']) {
    globalThis.fetch = async () => new Response(xml)
    await assert.rejects(substack('https://nikema.substack.com', signal()))
  }
})
test('generation rejects invalid JSON, oversized requests and all-source failures before storage', async () => {
  const request = (body: string) => new Request('http://localhost/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
  assert.equal((await generate(request('{'))).status, 400)
  assert.equal((await generate(request(JSON.stringify({ github: 'a'.repeat(2_000_001) })))) .status, 413)
  globalThis.fetch = async () => { throw new Error('offline') }
  assert.equal((await generate(request('{"github":"prophen"}'))).status, 422)
})
test('transient upstream failures retry once within the same deadline', async () => {
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    return calls === 1 ? new Response('temporarily unavailable', { status: 503 }) : new Response('<feed/>')
  }
  const result = await youtube('UCLl84JDMxsQx0yqSBsKE78Q', signal())
  assert.equal(calls, 2)
  assert.equal(result.coverage.count, 0)
})
test('bounds combined fact sheet without replacing observed counts with shortened title counts', async () => {
  globalThis.fetch = async url => {
    if (String(url).includes('substack')) return new Response(`<rss><channel>${Array.from({ length: 30 }, (_, i) => `<item><title>${'"'.repeat(200)}</title><pubDate>2026-12-01</pubDate><link>https://nikema.substack.com/p/${'x'.repeat(280)}${i}</link></item>`).join('')}</channel></rss>`)
    return new Response(`<feed>${Array.from({ length: 20 }, (_, i) => `<entry><title>${'V'.repeat(200)}</title><published>2026-12-01</published><yt:videoId>${String(i).padStart(11, '0')}</yt:videoId></entry>`).join('')}</feed>`)
  }
  const facts = await buildFactSheet(parseInput({ substack: 'nikema.substack.com', youtube: 'UCLl84JDMxsQx0yqSBsKE78Q' }))
  assert.ok(JSON.stringify(facts).length <= 14_000)
  assert.deepEqual(facts.sources.map(s => s.coverage.count), [30, 20])
  assert.ok(facts.sources[0].items.length < 20)
  assert.ok(facts.sources[0].coverage.note.includes('Title list shortened'))
})

test('full repo catalog is retained without consuming the narrative summary budget', async () => {
  const { narrativeFacts } = await import('../netlify/lib/narrativeFacts.ts')
  const items = Array.from({ length: 100 }, (_, i) => ({ title: `${'Repository '.repeat(8)}${i}`, date: '2026-10-01', url: `https://github.com/example/repository-${i}` }))
  const sheet = await buildFactSheet(parseInput({ github: 'example', imports: [{ source: 'github', publicOnly: true, items }] }))
  assert.equal(sheet.sources[0].catalog?.length, 100)
  assert.equal(sheet.sources[0].items.length, 20)
  assert.equal(sheet.sources[0].coverage.count, 100)
  assert.ok(JSON.stringify(narrativeFacts(sheet)).length <= 14_000)
  assert.ok(JSON.stringify(sheet).length > 14_000)
})
