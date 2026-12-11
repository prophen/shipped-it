import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRenameHandler } from '../netlify/functions/rename.ts'
const token = 'a'.repeat(43)
const body = { slug: 'my-rewind', token, displayName: '  Correct Name  ' }
const request = (value: unknown) => new Request('https://example.com/api/rename', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) })
test('rename validates input before storage and requires a matching creator token', async () => {
  let calls = 0
  const handler = createRenameHandler(async (slug, secret, name) => {
    calls++
    assert.equal(slug, body.slug); assert.equal(secret, token); assert.equal(name, 'Correct Name')
    return true
  })
  for (const invalid of [null, {}, { ...body, token: 'bad' }, { ...body, slug: '' }, { ...body, displayName: ' ' }, { ...body, displayName: 'x'.repeat(81) }, { ...body, extra: true }]) assert.equal((await handler(request(invalid))).status, 400)
  assert.equal((await handler(request({ ...body, displayName: 'x'.repeat(5000) }))).status, 413)
  assert.equal(calls, 0)
  const result = await handler(request(body))
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), { displayName: 'Correct Name' })
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.equal((await createRenameHandler(async () => false)(request(body))).status, 403)
  const failed = await createRenameHandler(async () => { throw new Error(token) })(request(body))
  assert.equal(failed.status, 503)
  assert.ok(!(await failed.text()).includes(token))
})
