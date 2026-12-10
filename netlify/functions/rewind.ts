import type { Config } from '@netlify/functions'
import { publicRewind, validSlug } from '../lib/publicRewind.ts'
import { json } from '../lib/response.ts'
export default async function rewind(request: Request): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405)
  const slug = new URL(request.url).pathname.split('/').pop() ?? ''
  if (!validSlug(slug)) return json({ error: 'Rewind not found.' }, 404)
  try {
    const result = await publicRewind(slug)
    return result ? json(result) : json({ error: 'Rewind not found.' }, 404)
  } catch { return json({ error: 'Storage may be waking up or temporarily unavailable. Please try again shortly.' }, 503) }
}
export const config: Config = { path: '/api/rewind/:slug' }
