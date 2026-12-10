import { after, before, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { NetlifyDB } from '@netlify/database-dev'
import { acquireGeneration, closeDatabase, database, findReusableRewind, fingerprint, hashToken, readRewind, readSourceCache, releaseGeneration, saveRewind, writeSourceCache } from '../netlify/lib/db.ts'
import { consumeGenerationLimit } from '../netlify/lib/ratelimit.ts'
import { fallback } from '../netlify/lib/fallback.ts'
import { createGenerateHandler } from '../netlify/functions/generate.ts'
import { editorialOptions, validateNarrative } from '../netlify/lib/narrative.ts'
import type { FactSheet, GenerateResult } from '../src/lib/types.ts'

const facts: FactSheet = { year: 2026, sources: [{ source: 'github', status: 'ok', items: [], coverage: { count: 0, oldest: null, newest: null, truncated: true, note: 'Limited public data.' } }] }
const input = { sources: { github: 'example' }, displayName: 'Example' }
const key = fingerprint(input.sources, 2026)
const originalConnection = process.env.NETLIFY_DB_URL
const local = new NetlifyDB({ logger: () => {} })
before(async () => {
  process.env.NETLIFY_DB_URL = await local.start()
  await local.applyMigrations('./netlify/database/migrations')
})
beforeEach(async () => { await local.exec('TRUNCATE rewinds, source_cache, generation_locks, generation_rate_limits, rate_limit_secret') })
after(async () => {
  await closeDatabase()
  await local.stop()
  if (originalConnection === undefined) delete process.env.NETLIFY_DB_URL; else process.env.NETLIFY_DB_URL = originalConnection
})
const request = () => new Request('http://localhost/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.99' }, body: JSON.stringify({ github: 'example' }) })
const context = { ip: '192.0.2.1' }
function ready() {
  const options = editorialOptions(facts)
  const narrative = validateNarrative({ headline: options.headlines[1], cardLine: options.cardLines[0], screens: options.screens.map(s => ({ source: s.source, line: s.lines[0] })), sourceIds: options.sourceIds }, facts)
  return { narrative, status: 'ready' as const, model: 'gpt-4o-mini' }
}

test('both statuses persist and public projection excludes ownership secrets', async () => {
  const lease = await acquireGeneration(key)
  assert.ok(lease)
  const result = await saveRewind(input, facts, { narrative: fallback(facts), model: null, status: 'fallback' }, lease)
  const rewind = await readRewind(result.slug)
  assert.equal(rewind?.status, 'fallback')
  assert.equal(rewind?.model, null)
  assert.deepEqual(rewind?.factSheet, facts)
  assert.ok(!JSON.stringify(rewind).includes(result.deleteToken))
  assert.ok(!JSON.stringify(rewind).includes(hashToken(result.deleteToken)))
  const stored = await local.query<{ delete_token_hash: string }>('SELECT delete_token_hash FROM rewinds')
  assert.equal(stored.rows[0].delete_token_hash, hashToken(result.deleteToken))
  const generated = await saveRewind(input, facts, ready(), lease)
  assert.equal((await readRewind(generated.slug))?.status, 'ready')
  assert.equal((await findReusableRewind(key, 'Example'))?.slug, generated.slug)
})
test('source cache and fallback cooldown expire; stale ready snapshots can refresh', async () => {
  await writeSourceCache(key, facts)
  assert.deepEqual(await readSourceCache(key), facts)
  await local.exec("UPDATE source_cache SET expires_at = now() - interval '1 second'")
  assert.equal(await readSourceCache(key), null)
  const lease = (await acquireGeneration(key))!
  await saveRewind(input, facts, { narrative: fallback(facts), model: null, status: 'fallback' }, lease)
  assert.ok(await findReusableRewind(key, 'Example'))
  await local.exec("UPDATE rewinds SET created_at = now() - interval '6 minutes'")
  assert.equal(await findReusableRewind(key, 'Example'), null)
  const result = await saveRewind(input, facts, ready(), lease)
  await local.exec("UPDATE rewinds SET created_at = now() - interval '2 days'")
  assert.equal(await findReusableRewind(key, 'Example'), null)
  assert.ok(await readRewind(result.slug), 'old share link must survive snapshot refresh')
})
test('concurrent leases have one owner; stale workers cannot save or release a newer lease', async () => {
  const leases = await Promise.all(Array.from({ length: 8 }, () => acquireGeneration(key)))
  assert.equal(leases.filter(Boolean).length, 1)
  const old = leases.find(Boolean)!
  await local.exec("UPDATE generation_locks SET expires_at = now() - interval '1 second'")
  const current = (await acquireGeneration(key))!
  assert.notEqual(current, old)
  await assert.rejects(saveRewind(input, facts, ready(), old))
  await releaseGeneration(key, old)
  assert.equal(await acquireGeneration(key), null)
  await releaseGeneration(key, current)
  assert.ok(await acquireGeneration(key))
})
test('atomic rolling hourly limit permits exactly three concurrent attempts and stores no raw IP', async () => {
  const results = await Promise.all(Array.from({ length: 12 }, () => consumeGenerationLimit('192.0.2.2')))
  assert.equal(results.filter(Boolean).length, 3)
  const rows = await local.query<{ ip_hash: string; attempts: string[] }>('SELECT ip_hash, attempts FROM generation_rate_limits')
  assert.equal(rows.rows[0].ip_hash.length, 64)
  assert.equal(rows.rows[0].attempts.length, 3)
  assert.ok(!JSON.stringify(rows.rows).includes('192.0.2.2'))
})
test('daily limit survives hourly rollover, expired rows are pruned, missing trusted IP fails closed', async () => {
  await consumeGenerationLimit('192.0.2.3')
  await local.exec("UPDATE generation_rate_limits SET attempts = ARRAY(SELECT now() - interval '2 hours' FROM generate_series(1, 8))")
  assert.equal(await consumeGenerationLimit('192.0.2.3'), false)
  await local.exec("UPDATE generation_rate_limits SET expires_at = now() - interval '1 second'")
  assert.equal(await consumeGenerationLimit('192.0.2.3'), true)
  await assert.rejects(consumeGenerationLimit(''))
})
test('handler reuses ready rewind without another fetch/model call or another delete token', async () => {
  let fetches = 0, modelCalls = 0
  const handler = createGenerateHandler({ buildFactSheet: async () => { fetches++; return facts }, writeNarrative: async () => { modelCalls++; return ready() } })
  const firstResponse = await handler(request(), context)
  assert.equal(firstResponse.status, 201)
  const first: GenerateResult = await firstResponse.json()
  assert.ok(first.deleteToken)
  const secondResponse = await handler(request(), context)
  assert.equal(secondResponse.status, 200)
  const second: GenerateResult = await secondResponse.json()
  assert.equal(second.reused, true)
  assert.equal(second.slug, first.slug)
  assert.equal(second.deleteToken, undefined)
  assert.equal(fetches, 1)
  assert.equal(modelCalls, 1)
})
test('a new display name makes a new tape from the cached facts; a blank one never inherits another name', async () => {
  let fetches = 0
  const handler = createGenerateHandler({ buildFactSheet: async () => { fetches++; return facts }, writeNarrative: async () => ready() })
  const make = async (body: object) => (await handler(new Request('http://localhost/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), context)).json() as Promise<GenerateResult>
  const named = await make({ youtube: '@some.channel', displayName: 'Ada' })
  assert.equal(named.rewind.displayName, 'Ada')
  const blank = await make({ youtube: '@some.channel' })
  assert.equal(blank.rewind.displayName, 'some.channel')
  assert.notEqual(blank.slug, named.slug)
  const again = await make({ youtube: '@some.channel', displayName: 'Ada' })
  assert.equal(again.slug, named.slug)
  assert.equal(again.reused, true)
  assert.equal(again.deleteToken, undefined)
  assert.equal(fetches, 1)
  // A tape saved before this, when only GitHub supplied a fallback name.
  await database().sql`UPDATE rewinds SET display_name = 'Your public year' WHERE slug = ${blank.slug}`
  assert.equal((await readRewind(blank.slug))?.displayName, 'some.channel')
})
test('expired fallback retries narrative from cached sources; forced fallback is stored honestly', async () => {
  let fetches = 0
  const previous = process.env.AI_FORCE_FALLBACK
  process.env.AI_FORCE_FALLBACK = 'true'
  try {
    const handler = createGenerateHandler({ buildFactSheet: async () => { fetches++; return facts } })
    const first = await (await handler(request(), context)).json() as GenerateResult
    assert.equal(first.rewind.status, 'fallback')
    await local.exec("UPDATE rewinds SET created_at = now() - interval '6 minutes'")
    const second = await (await handler(request(), context)).json() as GenerateResult
    assert.notEqual(first.slug, second.slug)
    assert.equal(second.rewind.status, 'fallback')
    assert.equal(fetches, 1)
  } finally { if (previous === undefined) delete process.env.AI_FORCE_FALLBACK; else process.env.AI_FORCE_FALLBACK = previous }
})
test('handler rate limits before source/model work and ignores spoofed forwarding headers', async () => {
  let fetches = 0
  const handler = createGenerateHandler({ buildFactSheet: async () => { fetches++; return facts } })
  await Promise.all(Array.from({ length: 3 }, () => consumeGenerationLimit(context.ip)))
  const response = await handler(request(), context)
  assert.equal(response.status, 429)
  assert.equal(response.headers.get('Retry-After'), '3600')
  assert.equal(fetches, 0)
  assert.equal((await handler(request())).status, 503)
})
test('all-source failures neither cache nor save and release the generation lease', async () => {
  const handler = createGenerateHandler({ buildFactSheet: async () => ({ ...facts, sources: facts.sources.map(s => ({ ...s, status: 'error' })) }) })
  assert.equal((await handler(request(), context)).status, 422)
  assert.equal(await readSourceCache(key), null)
  assert.equal(await findReusableRewind(key, 'example'), null)
  assert.ok(await acquireGeneration(key))
})
test('an in-flight generation returns retryable conflict instead of making a second model call', async () => {
  await acquireGeneration(key)
  const handler = createGenerateHandler({ buildFactSheet: async () => { throw new Error('Should not fetch') } })
  const response = await handler(request(), context)
  assert.equal(response.status, 409)
  assert.equal(response.headers.get('Retry-After'), '5')
  const rows = await database().sql`SELECT * FROM rewinds`
  assert.equal(rows.length, 0)
})
test('partial ready snapshots and their source cache expire quickly, complete snapshots get 24 hours', async () => {
  const partial = { ...facts, sources: facts.sources.map(s => ({ ...s, coverage: { ...s.coverage, completeness: 'partial' as const } })) }
  const full = { ...facts, sources: facts.sources.map(s => ({ ...s, coverage: { ...s.coverage, completeness: 'complete' as const } })) }
  const lease = (await acquireGeneration(key))!
  const first = await saveRewind(input, partial, ready(), lease)
  await writeSourceCache(key, partial)
  await local.exec("UPDATE rewinds SET created_at = now() - interval '6 minutes'")
  assert.equal(await findReusableRewind(key, 'Example'), null)
  const partialTTL = await local.query<{ seconds: number }>('SELECT extract(epoch from expires_at - fetched_at)::int AS seconds FROM source_cache')
  assert.ok(partialTTL.rows[0].seconds <= 300)
  const second = await saveRewind(input, full, ready(), lease)
  assert.notEqual(first.slug, second.slug)
  await local.exec("UPDATE rewinds SET created_at = now() - interval '6 minutes'")
  assert.equal((await findReusableRewind(key, 'Example'))?.slug, second.slug)
  await writeSourceCache(key, full)
  const fullTTL = await local.query<{ seconds: number }>('SELECT extract(epoch from expires_at - fetched_at)::int AS seconds FROM source_cache')
  assert.ok(fullTTL.rows[0].seconds >= 86399)
})

test('deletion requires the exact token and removes only that rewind plus its source cache', async () => {
  const { deleteRewind } = await import('../netlify/lib/db.ts')
  const lease = (await acquireGeneration(key))!
  const first = await saveRewind(input, facts, ready(), lease)
  const second = await saveRewind(input, facts, ready(), lease)
  await writeSourceCache(key, facts)
  assert.equal(await deleteRewind('x'.repeat(43)), false)
  assert.ok(await readRewind(first.slug))
  assert.ok(await readSourceCache(key))
  assert.equal(await deleteRewind(first.deleteToken), true)
  assert.equal(await readRewind(first.slug), null)
  assert.ok(await readRewind(second.slug), 'separate snapshot must survive')
  assert.equal(await readSourceCache(key), null)
  assert.equal(await deleteRewind(first.deleteToken), false)
  assert.ok(!JSON.stringify(await local.query('SELECT * FROM rewinds')).includes(hashToken(first.deleteToken)))
})

test('site preview cache expires and concurrent screenshot requests respect the monthly cap', async () => {
  const { readPreviewCache, savePreviewCache, allowScreenshot } = await import('../netlify/lib/sitePreviewStore.ts')
  await savePreviewCache('preview-fixture', { kind: 'social', image: 'public-image' })
  assert.deepEqual(await readPreviewCache('preview-fixture'), { kind: 'social', image: 'public-image' })
  await local.exec("UPDATE site_preview_cache SET expires_at = now() - interval '1 second'")
  assert.equal(await readPreviewCache('preview-fixture'), null)
  const month = new Date().toISOString().slice(0, 7)
  await database().sql`INSERT INTO site_preview_usage(month,screenshots) VALUES(${month},898) ON CONFLICT(month) DO UPDATE SET screenshots=898`
  const allowed = await Promise.all(Array.from({ length: 6 }, () => allowScreenshot()))
  assert.equal(allowed.filter(Boolean).length, 2)
  assert.equal(await allowScreenshot(), false)
})
