import type { Config, Context } from '@netlify/functions'
import { YEAR } from '../../src/lib/types.ts'
import { parseInput, InputError } from '../lib/input.ts'
import { buildFactSheet } from '../lib/factSheet.ts'
import { writeNarrative } from '../lib/narrative.ts'
import { acquireGeneration, findReusableRewind, fingerprint, readRewind, readSourceCache, releaseGeneration, saveRewind, tapeName, writeSourceCache } from '../lib/db.ts'
import { consumeGenerationLimit } from '../lib/ratelimit.ts'
import { json } from '../lib/response.ts'

const dependencies = { buildFactSheet, writeNarrative, acquireGeneration, findReusableRewind, readRewind, readSourceCache, releaseGeneration, saveRewind, writeSourceCache, consumeGenerationLimit }
export function createGenerateHandler(overrides: Partial<typeof dependencies> = {}) {
  const deps = { ...dependencies, ...overrides }
  return async function generate(request: Request, context?: Pick<Context, 'ip'>): Promise<Response> {
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405)
    if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Send application/json.' }, 415)
    let key: string | undefined
    let lease: string | null = null
    try {
      const reader = request.body?.getReader()
      if (!reader) return json({ error: 'Send a JSON body.' }, 400)
      const chunks: Uint8Array[] = []
      let size = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.byteLength
        if (size > 2_000_000) { await reader.cancel(); return json({ error: 'Request too large.' }, 413) }
        chunks.push(value)
      }
      const input = parseInput(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      // Only Netlify's trusted context, never caller-supplied forwarding headers.
      if (!await deps.consumeGenerationLimit(context?.ip ?? '')) return json({ error: 'Generation limit reached (3 per hour, 8 per day). Try again later.' }, 429, { 'Retry-After': '3600' })
      key = fingerprint(input.sources, YEAR, input.imports)
      const reused = await deps.findReusableRewind(key, tapeName(input))
      if (reused) return json({ slug: reused.slug, rewind: reused, reused: true })
      lease = await deps.acquireGeneration(key)
      if (!lease) return json({ error: 'A rewind for these sources is already being generated. Try again shortly.' }, 409, { 'Retry-After': '5' })
      // Another request may have completed between the initial lookup and lease.
      const completed = await deps.findReusableRewind(key, tapeName(input))
      if (completed) return json({ slug: completed.slug, rewind: completed, reused: true })
      let factSheet = await deps.readSourceCache(key)
      if (!factSheet) {
        factSheet = await deps.buildFactSheet(input)
        if (factSheet.sources.every(s => s.status === 'error')) return json({ error: 'We could not read any of your public sources. Check the links or try again later.', sampleAvailable: true }, 422)
        await deps.writeSourceCache(key, factSheet)
      }
      const narrative = await deps.writeNarrative(factSheet)
      const result = await deps.saveRewind(input, factSheet, narrative, lease)
      const rewind = await deps.readRewind(result.slug)
      if (!rewind) throw new Error('Saved rewind unavailable')
      return json({ ...result, rewind, reused: false }, 201)
    } catch (error) {
      if (error instanceof InputError || error instanceof SyntaxError) return json({ error: error instanceof InputError ? error.message : 'Send valid JSON.' }, 400)
      return json({ error: 'We could not save your rewind. Please try again shortly.' }, 503)
    } finally {
      // Lease expiration is a backstop if cleanup fails; don't hide a saved token.
      if (key && lease) await deps.releaseGeneration(key, lease).catch(() => {})
    }
  }
}
export default createGenerateHandler()
export const config: Config = {
  path: '/api/generate',
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
