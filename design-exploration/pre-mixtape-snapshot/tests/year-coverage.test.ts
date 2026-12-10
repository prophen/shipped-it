import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { github } from '../netlify/lib/sources/github.ts'
import { substack } from '../netlify/lib/sources/substack.ts'
import { youtube } from '../netlify/lib/sources/youtube.ts'
import { parseInput } from '../netlify/lib/input.ts'
import { buildFactSheet } from '../netlify/lib/factSheet.ts'
import { fingerprint } from '../netlify/lib/db.ts'
import { fallback } from '../netlify/lib/fallback.ts'
import { parseArchiveFile } from '../src/lib/importFile.ts'
import { createHash } from 'node:crypto'
const originalFetch = globalThis.fetch
const originalKey = process.env.YOUTUBE_API_KEY
afterEach(() => { globalThis.fetch = originalFetch; if (originalKey === undefined) delete process.env.YOUTUBE_API_KEY; else process.env.YOUTUBE_API_KEY = originalKey })
const signal = () => AbortSignal.timeout(5000)
const repo = (i: number) => ({ name: `repo-${i}`, fork: false, private: false, pushed_at: '2027-01-02', created_at: '2020-01-01' })
const commit = (i: number) => ({ sha: `commit-${i}`, commit: { committer: { date: '2026-06-01T00:00:00Z' } } })
test('GitHub scans beyond first 100 repos and 100 commits, including repos last pushed after the year', async () => {
  let repoPages = 0, commitPages = 0
  globalThis.fetch = async raw => {
    const url = new URL(String(raw)), page = Number(url.searchParams.get('page'))
    if (url.pathname.endsWith('/repos')) {
      repoPages++
      return Response.json(page === 1 ? Array.from({ length: 100 }, (_, i) => repo(i)) : [repo(100)])
    }
    commitPages++
    return Response.json(page === 1 ? Array.from({ length: 100 }, (_, i) => commit(i)) : [commit(100), commit(101)])
  }
  const facts = await github('example', signal())
  assert.equal(repoPages, 2)
  assert.equal(commitPages, 202)
  assert.equal(facts.coverage.count, 101)
  assert.equal(facts.commits?.count, 10302)
  assert.equal(facts.coverage.completeness, 'complete')
  assert.equal(facts.items.length, 20)
  assert.equal(facts.coverage.highlightsTruncated, true)
  assert.equal(facts.coverage.truncated, false)
})
test('GitHub preserves collected commits but never reports completeness when a later page fails', async () => {
  globalThis.fetch = async raw => {
    const url = new URL(String(raw))
    if (url.pathname.endsWith('/repos')) return Response.json([repo(0)])
    if (url.searchParams.get('page') === '1') return Response.json(Array.from({ length: 100 }, (_, i) => commit(i)))
    return new Response('', { status: 403 })
  }
  const facts = await github('example', signal())
  assert.equal(facts.commits?.count, 100)
  assert.equal(facts.commits?.truncated, true)
  assert.equal(facts.coverage.completeness, 'partial')
  assert.match(fallback({ year: 2026, sources: [facts] }).headline, /partial/)
})
test('Substack exhausts cursor pages and counts older-year-filtered history beyond 20 posts', async () => {
  const cursors: (string | null)[] = []
  globalThis.fetch = async raw => {
    const cursor = new URL(String(raw)).searchParams.get('cursor'); cursors.push(cursor)
    const offset = cursor ? Number(cursor) : 0
    const posts = Array.from({ length: 12 }, (_, i) => ({ title: `Post ${offset + i}`, post_date: offset === 24 ? '2025-01-01' : '2026-01-01', canonical_url: `https://example.substack.com/p/${offset + i}` }))
    return Response.json({ posts, nextCursor: offset < 24 ? String(offset + 12) : null })
  }
  const facts = await substack('https://example.substack.com', signal())
  assert.deepEqual(cursors, [null, '12', '24'])
  assert.equal(facts.coverage.count, 24)
  assert.equal(facts.items.length, 20)
  assert.equal(facts.coverage.completeness, 'complete')
  assert.equal(facts.coverage.truncated, false)
})
test('repeated Substack cursor cannot falsely mark the archive complete', async () => {
  globalThis.fetch = async () => Response.json({ posts: [{ title: 'Post', post_date: '2026-02-01', canonical_url: 'https://example.substack.com/p/one' }], nextCursor: 'repeated' })
  const facts = await substack('https://example.substack.com', signal())
  assert.equal(facts.coverage.count, 1)
  assert.equal(facts.coverage.completeness, 'partial')
})
test('YouTube API paginates uploads using video publication dates, not playlist insertion dates', async () => {
  process.env.YOUTUBE_API_KEY = 'test-only'
  let calls = 0
  globalThis.fetch = async raw => {
    const url = new URL(String(raw)); calls++
    if (url.pathname.endsWith('/channels')) return Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UUexample' } } }] })
    const second = url.searchParams.has('pageToken')
    return Response.json({ items: Array.from({ length: second ? 12 : 50 }, (_, i) => ({
      snippet: { title: `Video ${i}`, publishedAt: '2025-01-01' },
      contentDetails: { videoId: String((second ? 50 : 0) + i).padStart(11, '0'), videoPublishedAt: '2026-02-01' },
    })), ...(second ? {} : { nextPageToken: 'page-two' }) })
  }
  const facts = await youtube('UCLl84JDMxsQx0yqSBsKE78Q', signal())
  assert.equal(calls, 3)
  assert.equal(facts.coverage.count, 62)
  assert.equal(facts.items.length, 20)
  assert.equal(facts.coverage.completeness, 'complete')
})
test('YouTube unavailable upload entries and repeated page tokens prevent a full-coverage claim', async () => {
  process.env.YOUTUBE_API_KEY = 'test-only'
  globalThis.fetch = async raw => String(raw).includes('/channels?')
    ? Response.json({ items: [{ contentDetails: { relatedPlaylists: { uploads: 'UUexample' } } }] })
    : Response.json({ items: [{ snippet: { title: 'Unavailable' }, contentDetails: { videoId: 'abcdefghijk' } }], nextPageToken: 'repeat' })
  const facts = await youtube('UCLl84JDMxsQx0yqSBsKE78Q', signal())
  assert.equal(facts.coverage.completeness, 'partial')
})
test('unkeyed YouTube feed stays explicitly partial even if fewer than 15 items are returned', async () => {
  delete process.env.YOUTUBE_API_KEY
  globalThis.fetch = async () => new Response('<feed><entry><title>A</title><published>2026-01-01</published><yt:videoId>abcdefghijk</yt:videoId></entry></feed>')
  const facts = await youtube('UCLl84JDMxsQx0yqSBsKE78Q', signal())
  assert.equal(facts.coverage.completeness, 'partial')
  assert.equal(facts.coverage.method, 'youtube-rss')
})
test('full import counts all records, deduplicates, filters period and never claims independent verification', async () => {
  globalThis.fetch = async () => { throw new Error('Imports must not fetch') }
  const items = Array.from({ length: 80 }, (_, i) => ({ title: `Post ${i}`, date: i === 79 ? '2025-01-01' : '2026-01-01', url: `https://example.substack.com/p/${i}` }))
  const input = parseInput({ substack: 'example.substack.com', imports: [{ source: 'substack', publicOnly: true, items: [...items, items[0]] }] })
  const facts = await buildFactSheet(input)
  assert.equal(facts.sources[0].coverage.count, 79)
  assert.equal(facts.sources[0].items.length, 20)
  assert.equal(facts.sources[0].coverage.completeness, 'imported')
  assert.match(fallback(facts).stats[0].label, /supplied archive/)
})
test('imports reject private-data fields, unsafe hosts, incorrect ownership and conflicting duplicates', () => {
  const item = { title: 'A', date: '2026-01-01', url: 'https://example.substack.com/p/a' }
  const body = (items: unknown[]) => ({ substack: 'example.substack.com', imports: [{ source: 'substack', publicOnly: true, items }] })
  for (const items of [[{ ...item, email: 'private@example.com' }], [{ ...item, url: 'http://127.0.0.1' }], [{ ...item, url: 'https://other.substack.com/p/a' }], [item, { ...item, title: 'conflict' }]]) assert.throws(() => parseInput(body(items)))
})
test('collection-version and archive contents change cache identity; equivalent archive order does not', () => {
  const sources = { github: 'example' }
  const old = createHash('sha256').update(JSON.stringify({ year: 2026, github: 'example', substack: '', youtube: '' })).digest('hex')
  assert.notEqual(fingerprint(sources, 2026), old)
  const items = ['a', 'b'].map(name => ({ title: name, date: '2026-01-01', url: `https://github.com/example/${name}` }))
  const a = parseInput({ github: 'example', imports: [{ source: 'github', publicOnly: true, items }] })
  const b = parseInput({ github: 'example', imports: [{ source: 'github', publicOnly: true, items: [...items].reverse() }] })
  assert.equal(fingerprint(a.sources, 2026, a.imports), fingerprint(b.sources, 2026, b.imports))
  assert.notEqual(fingerprint(a.sources, 2026, a.imports), fingerprint(a.sources, 2026))
})
test('CSV parser handles quoted commas and rejects subscriber exports before upload', () => {
  const archive = parseArchiveFile('title,date,url\n"A title, with commas",2026-01-01,https://example.substack.com/p/a\n', 'posts.csv', 'substack')
  assert.equal(archive.items[0].title, 'A title, with commas')
  assert.throws(() => parseArchiveFile('email,name\nprivate@example.com,Private\n', 'subscribers.csv', 'substack'))
})
test('GitHub treats only an explicit empty-repository response as exhausted, not an arbitrary conflict', async () => {
  for (const [message, expected] of [['Git Repository is empty.', 'complete'], ['A different conflict', 'partial']]) {
    globalThis.fetch = async raw => String(raw).includes('/repos?') ? Response.json([{ ...repo(0), size: 0 }]) : Response.json({ message }, { status: 409 })
    const facts = await github('example', signal())
    assert.equal(facts.coverage.completeness, expected)
  }
})
test('Substack missing pagination metadata is not interpreted as end of archive', async () => {
  globalThis.fetch = async raw => String(raw).includes('/api/v1/archive') ? Response.json({ posts: [] }) : new Response('<rss><channel><title>Fallback feed</title></channel></rss>')
  const facts = await substack('https://example.substack.com', signal())
  assert.equal(facts.coverage.completeness, 'partial')
})
