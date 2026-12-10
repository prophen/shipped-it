import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDeleteHandler } from '../netlify/functions/delete.ts'
const token = 'a'.repeat(43)
const request = (body: unknown) => new Request('https://example.com/api/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
test('delete rejects missing, invalid, extra-field and oversized payloads before accessing storage', async () => {
  let calls = 0
  const handler = createDeleteHandler(async () => { calls++; return true })
  for (const body of [{}, null, [], { token: 'short' }, { token, slug: 'anything' }, { token: 123 }]) assert.equal((await handler(request(body))).status, 400)
  assert.equal((await handler(request({ token: 'a'.repeat(5000) }))).status, 413)
  assert.equal((await handler(new Request('https://example.com/api/delete'))).status, 405)
  assert.equal((await handler(new Request('https://example.com/api/delete', { method: 'POST', body: token }))).status, 415)
  assert.equal(calls, 0)
})
test('delete returns no token, uses generic invalid-token errors, and handles storage failures', async () => {
  let received = ''
  const good = await createDeleteHandler(async t => { received = t; return true })(request({ token }))
  assert.equal(received, token)
  assert.equal(good.status, 200)
  assert.deepEqual(await good.json(), { deleted: true })
  assert.equal(good.headers.get('cache-control'), 'no-store')
  assert.equal((await createDeleteHandler(async () => false)(request({ token }))).status, 403)
  const failed = await createDeleteHandler(async () => { throw new Error(token) })(request({ token }))
  assert.equal(failed.status, 503)
  assert.ok(!(await failed.text()).includes(token))
})
