import type { Config } from '@netlify/functions'
import { deleteRewind } from '../lib/db.ts'
import { json } from '../lib/response.ts'
export function createDeleteHandler(remove = deleteRewind) {
  return async function deleteHandler(request: Request): Promise<Response> {
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405)
    if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Send application/json.' }, 415)
    try {
      const reader = request.body?.getReader()
      if (!reader) return json({ error: 'Enter your delete token.' }, 400)
      const chunks: Uint8Array[] = []; let size = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > 4096) { await reader.cancel(); return json({ error: 'Request too large.' }, 413) }
        chunks.push(value)
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => k !== 'token') || typeof body.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(body.token)) return json({ error: 'Enter the complete delete token shown when you created your rewind.' }, 400)
      if (!await remove(body.token)) return json({ error: 'No rewind matches that token. Check it, or the rewind may already be deleted.' }, 403)
      return json({ deleted: true })
    } catch (error) {
      if (error instanceof SyntaxError) return json({ error: 'Send valid JSON.' }, 400)
      return json({ error: 'Storage may be waking up or temporarily unavailable. Please try again shortly.' }, 503, { 'Retry-After': '5' })
    }
  }
}
export default createDeleteHandler()
export const config: Config = { path: '/api/delete', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } }
