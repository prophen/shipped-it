import type { Config } from '@netlify/functions'
import { publicRewind } from '../lib/publicRewind.ts'
import { acquireGeneration, releaseGeneration } from '../lib/db.ts'
import { makeArticlePreview } from '../lib/articlePreview.ts'
import type { ArticlePreview } from '../lib/articlePreview.ts'
import { previewKey, readPreviewCache, savePreviewCache } from '../lib/sitePreviewStore.ts'
import { publicUrl } from '../lib/safePublicFetch.ts'
import { json } from '../lib/response.ts'

export default async function articlePreview(request: Request): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'Use GET.' }, 405)
  const url = new URL(request.url)
  const slug = url.searchParams.get('slug') ?? '', id = url.searchParams.get('item') ?? ''
  if (!slug || !id || slug.length > 40 || id.length > 300) return json({ error: 'Invalid article request.' }, 400)
  let lease: string | null = null, key = ''
  try {
    const rewind = await publicRewind(slug)
    const source = rewind?.factSheet.sources.find(s => s.source === 'substack' && s.status === 'ok')
    const item = (source?.catalog ?? source?.items)?.find(i => i.id === id)
    if (!item) return json({ error: 'Article not found.' }, 404)
    const article = publicUrl(item.url)
    article.search = ''; article.hash = ''
    key = previewKey(`article-v2:${article.href}`)
    let result = await readPreviewCache<ArticlePreview>(key)
    if (url.searchParams.get('image') === '1') {
      if (!result?.image || !result.mime) return json({ error: 'Cover unavailable.' }, 404)
      return new Response(Buffer.from(result.image, 'base64'), { headers: { 'Content-Type': result.mime, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" } })
    }
    if (!result) {
      lease = await acquireGeneration(`preview:${key}`)
      if (!lease) return json({ pending: true }, 202, { 'Retry-After': '3' })
      result = await readPreviewCache<ArticlePreview>(key)
      if (!result) {
        try { result = await makeArticlePreview(article.href, AbortSignal.timeout(20_000)) } catch { result = {} }
        await savePreviewCache(key, result, result.image ? 86400 : 900)
      }
    }
    const params = new URLSearchParams({ slug, item: id, image: '1' })
    return json({ publication: result.publication ?? null, description: result.description ?? null, imageUrl: result.image ? `/api/article-preview?${params}` : null })
  } catch { return json({ error: 'Article preview is temporarily unavailable.' }, 503) }
  finally { if (key && lease) await releaseGeneration(`preview:${key}`, lease).catch(() => {}) }
}
export const config: Config = { path: '/api/article-preview', rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] } }
