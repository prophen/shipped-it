import { load } from 'cheerio'
import { safePublicFetch } from './safePublicFetch.ts'
import { rasterMime, socialImages } from './sitePreview.ts'
import type { PublicFetcher } from './sitePreview.ts'

export interface ArticlePreview { publication?: string; description?: string; image?: string; mime?: string }
/** Read only public sharing metadata, never article bodies or subscription endpoints. */
export async function makeArticlePreview(url: string, signal: AbortSignal, fetcher: PublicFetcher = safePublicFetch): Promise<ArticlePreview> {
  const page = await fetcher(url, signal, 1_000_000)
  if (page.status !== 200 || !/text\/html/i.test(page.contentType)) return {}
  const $ = load(page.body.toString('utf8'))
  const meta = (keys: string[], max: number) => {
    for (const key of keys) {
      const value = $('meta').toArray().find(el => ($(el).attr('property') ?? $(el).attr('name'))?.toLowerCase() === key)
      const text = value ? ($(value).attr('content') ?? '').replace(/\s+/g, ' ').trim() : ''
      if (text) return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text
    }
    return undefined
  }
  let publication = meta(['og:site_name'], 100)
  if (!publication) for (const script of $('script[type="application/ld+json"]').toArray().slice(0, 10)) {
    try {
      const data = JSON.parse($(script).text())
      const entries = Array.isArray(data) ? data : [data, ...(Array.isArray(data?.['@graph']) ? data['@graph'] : [])]
      for (const entry of entries) {
        if (!['Article', 'NewsArticle', 'BlogPosting'].includes(entry?.['@type'])) continue
        const name = entry?.publisher?.name
        if (typeof name === 'string' && name.trim()) { publication = name.replace(/\s+/g, ' ').trim().slice(0, 100); break }
      }
    } catch { /* Ignore malformed structured sharing metadata. */ }
    if (publication) break
  }
  const result: ArticlePreview = { publication, description: meta(['og:description', 'twitter:description', 'description'], 240) }
  for (const image of socialImages(page.body.toString('utf8'), page.url)) {
    try {
      const response = await fetcher(image, signal)
      const mime = rasterMime(response)
      if (mime) return { ...result, mime, image: response.body.toString('base64') }
    } catch { /* Metadata remains useful without artwork. */ }
  }
  return result
}
