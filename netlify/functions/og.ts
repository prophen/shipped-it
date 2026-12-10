import type { Config } from '@netlify/functions'
import { publicRewind } from '../lib/publicRewind.ts'
import { renderOg } from '../lib/og.ts'
import { sharedPicks } from '../../src/lib/journey.ts'
import { readLook } from '../../src/lib/personal.ts'
import { json } from '../lib/response.ts'
export default async function og(request: Request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'Use GET.' }, 405)
  const url = new URL(request.url), slug = url.pathname.split('/').pop()?.replace(/\.png$/, '') ?? ''
  try {
    const rewind = await publicRewind(slug)
    if (!rewind) return json({ error: 'Rewind not found.' }, 404)
    const png = await renderOg(rewind, sharedPicks(rewind, url.search), readLook(url.search))
    return new Response(request.method === 'HEAD' ? null : png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch { return json({ error: 'The share image is temporarily unavailable.' }, 503) }
}
export const config: Config = { path: '/og/:slug.png' }
