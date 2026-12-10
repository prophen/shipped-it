import type { Config } from '@netlify/functions'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { publicRewind } from '../lib/publicRewind.ts'
import { sharedPicks } from '../../src/lib/journey.ts'
import { readLook } from '../../src/lib/personal.ts'
import { storyHtml } from '../lib/storyHtml.ts'
export default async function story(request: Request) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response('Use GET.', { status: 405 })
  const url = new URL(request.url), slug = url.pathname.split('/').pop() ?? ''
  try {
    const template = process.env.NETLIFY_DEV === 'true'
      ? await (await fetch('http://localhost:5173/', { signal: AbortSignal.timeout(3000) })).text()
      : await readFile(resolve('dist/index.html'), 'utf8')
    const rewind = await publicRewind(slug)
    if (!rewind) return new Response(request.method === 'HEAD' ? null : template, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
    return new Response(request.method === 'HEAD' ? null : storyHtml(template, rewind, url.origin, sharedPicks(rewind, url.search), readLook(url.search)), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
  } catch { return new Response('Your rewind is temporarily unavailable. Please retry shortly.', { status: 503 }) }
}
export const config: Config = { path: '/r/:slug' }
