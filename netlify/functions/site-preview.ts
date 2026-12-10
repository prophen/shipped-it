import type { Config } from '@netlify/functions'
import { publicRewind } from '../lib/publicRewind.ts'
import { acquireGeneration, releaseGeneration } from '../lib/db.ts'
import { fetchJson } from '../lib/sources/http.ts'
import { discoverSites, makeSitePreview } from '../lib/sitePreview.ts'
import type { SiteCandidate, Preview } from '../lib/sitePreview.ts'
import { allowScreenshot, previewKey, readPreviewCache, savePreviewCache } from '../lib/sitePreviewStore.ts'
import { json } from '../lib/response.ts'

async function repoSites(repo: string, signal: AbortSignal): Promise<SiteCandidate[]> {
  const key = previewKey(`repo-sites-v2:${repo}`)
  const cached = await readPreviewCache<SiteCandidate[]>(key)
  if (cached) return cached
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json' }
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  const data = await fetchJson(`https://api.github.com/repos/${repo}`, signal, headers) as { private?: boolean; homepage?: unknown; description?: unknown }
  if (data.private !== false) throw new Error('Public repo unavailable')
  const homepage = typeof data.homepage === 'string' ? data.homepage : null
  const description = typeof data.description === 'string' ? data.description : null
  let sites = discoverSites(homepage, description)
  if (!sites.length) {
    try {
      const readme = await fetchJson(`https://api.github.com/repos/${repo}/readme`, signal, headers) as { encoding?: string; size?: number; content?: string }
      if (readme.encoding === 'base64' && typeof readme.content === 'string' && (readme.size ?? Infinity) <= 150_000) sites = discoverSites(homepage, description, Buffer.from(readme.content, 'base64').toString('utf8').slice(0, 150_000))
    } catch { /* Missing README is not a generation error. */ }
  }
  // Repository links are editable; keep discovery fresh independently of the image cache.
  await savePreviewCache(key, sites, 300)
  return sites
}
export default async function sitePreview(request: Request): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405)
  const url = new URL(request.url)
  const slug = url.searchParams.get('slug') ?? '', id = url.searchParams.get('item') ?? ''
  if (id.length > 300 || slug.length > 40 || (url.searchParams.get('site')?.length ?? 0) > 500) return json({ error: 'Invalid preview request.' }, 400)
  let lease: string | null = null, key = ''
  try {
    const rewind = await publicRewind(slug)
    const source = rewind?.factSheet.sources.find(s => s.source === 'github' && s.status === 'ok')
    const item = (source?.catalog ?? source?.items)?.find(i => i.id === id)
    if (!item) return json({ error: 'Project not found.' }, 404)
    const repoUrl = new URL(item.url)
    if (repoUrl.origin !== 'https://github.com' || repoUrl.username || repoUrl.password || !/^\/[\w-]+\/[\w.-]+$/.test(repoUrl.pathname)) return json({ error: 'Not a public repository link.' }, 400)
    const signal = AbortSignal.timeout(24_000)
    const sites = await repoSites(repoUrl.pathname.slice(1), signal)
    const chosen = url.searchParams.get('site') ?? sites[0]?.url
    if (!chosen) return json({ sites, kind: 'none', siteUrl: null, imageUrl: null })
    if (!sites.some(site => site.url === chosen)) return json({ error: 'Choose a site discovered in this public repository.' }, 400)
    const mode = url.searchParams.get('mode') === 'screenshot' ? 'screenshot' : 'auto'
    key = previewKey(`site-image-v1:${chosen}:${mode}`)
    let result = await readPreviewCache<Preview>(key)
    if (url.searchParams.get('image') === '1') {
      if (!result?.image || !result.mime) return json({ error: 'Preview unavailable.' }, 404)
      return new Response(Buffer.from(result.image, 'base64'), { headers: { 'Content-Type': result.mime, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } })
    }
    if (!result) {
      lease = await acquireGeneration(`preview:${key}`)
      if (!lease) return json({ pending: true, sites }, 202, { 'Retry-After': '3' })
      result = await readPreviewCache<Preview>(key)
      if (!result) {
        try { result = await makeSitePreview(chosen, mode, signal, undefined, allowScreenshot) } catch { result = { siteUrl: chosen, kind: 'none' } }
        await savePreviewCache(key, result, result.kind === 'none' ? 900 : 86400)
      }
    }
    const params = new URLSearchParams({ slug, item: id, site: chosen, mode, image: '1' })
    return json({ sites, siteUrl: result.siteUrl, kind: result.kind, imageUrl: result.image ? `/api/site-preview?${params}` : null })
  } catch { return json({ error: 'Site preview is temporarily unavailable. The repository link still works.' }, 503) }
  finally { if (key && lease) await releaseGeneration(`preview:${key}`, lease).catch(() => {}) }
}
export const config: Config = { path: '/api/site-preview', rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] } }
