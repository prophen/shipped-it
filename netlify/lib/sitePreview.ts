import { load } from 'cheerio'
import { publicUrl, safePublicFetch } from './safePublicFetch.ts'
import type { PublicResponse } from './safePublicFetch.ts'
export interface SiteCandidate { url: string; source: 'website' | 'description' | 'readme' }
export interface Preview { siteUrl: string; kind: 'social' | 'screenshot' | 'none'; mime?: string; image?: string }
export type PublicFetcher = typeof safePublicFetch
const excluded = /(^|\.)(github\.com|githubusercontent\.com|shields\.io|npmjs\.com|youtube\.com|youtu\.be|twitter\.com|x\.com|linkedin\.com|buymeacoffee\.com|ko-fi\.com|opensource\.org)$/i
export function candidateUrl(value: string): string | null {
  try {
    const url = publicUrl(value.trim().replace(/^http:\/\//, 'https://'))
    // A release page is a useful public destination for native apps without a separate website.
    const release = url.hostname === 'github.com' && /^\/[\w-]+\/[\w.-]+\/releases(?:\/tag\/[^/]+)?\/?$/.test(url.pathname)
    if ((excluded.test(url.hostname) && !release) || /(?:^|\/)api(?:\/|$)/i.test(url.pathname) || /\.(png|jpe?g|gif|svg|webp|pdf|zip|mp4)$/i.test(url.pathname)) return null
    // Repo metadata can accidentally contain session/query tokens: never forward them.
    url.search = ''; url.hash = ''
    return url.href.length <= 500 ? url.href : null
  } catch { return null }
}
export function discoverSites(homepage: string | null, description: string | null, readme = ''): SiteCandidate[] {
  const output: SiteCandidate[] = []
  const add = (value: string, source: SiteCandidate['source']) => { const url = candidateUrl(value.replace(/[).,;]+$/, '')); if (url && !output.some(item => item.url === url) && output.length < 5) output.push({ url, source }) }
  if (homepage) add(homepage, 'website')
  for (const link of description?.match(/https?:\/\/[^\s<>"')]+/g) ?? []) add(link, 'description')
  // Prioritize demo/live links ahead of documentation links in a README.
  const markdown = [...readme.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)].sort((a, b) => Number(/demo|live|website|app|try/i.test(b[1])) - Number(/demo|live|website|app|try/i.test(a[1])))
  for (const link of markdown) add(link[2], 'readme')
  for (const link of readme.match(/https?:\/\/[^\s<>"')]+/g) ?? []) add(link, 'readme')
  return output
}
export function socialImages(html: string, pageUrl: string): string[] {
  const $ = load(html), result: string[] = []
  for (const key of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) {
    $('meta').each((_i, element) => {
      if (($(element).attr('property') ?? $(element).attr('name'))?.toLowerCase() !== key) return
      try { const url = publicUrl($(element).attr('content') ?? '', pageUrl).href; if (!result.includes(url)) result.push(url) } catch { /* Ignore unsafe metadata. */ }
    })
  }
  return result.slice(0, 3)
}
export function rasterMime(response: PublicResponse): string | null {
  if (response.status !== 200) return null
  const b = response.body
  if (b.length < 16) return null
  if (b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && /image\/png/i.test(response.contentType)) return 'image/png'
  if (b[0] === 255 && b[1] === 216 && b[2] === 255 && /image\/jpe?g/i.test(response.contentType)) return 'image/jpeg'
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' && /image\/webp/i.test(response.contentType)) return 'image/webp'
  return null
}
export async function makeSitePreview(site: string, mode: 'auto' | 'screenshot', signal: AbortSignal, fetcher: PublicFetcher = safePublicFetch, allowScreenshot: () => Promise<boolean> = async () => false): Promise<Preview> {
  const page = await fetcher(site, signal, 1_000_000)
  const empty: Preview = { siteUrl: page.url, kind: 'none' }
  if (page.status !== 200 || !/text\/html/i.test(page.contentType)) return empty
  if (mode === 'auto') for (const image of socialImages(page.body.toString('utf8'), page.url)) {
    try { const response = await fetcher(image, signal); const mime = rasterMime(response); if (mime) return { siteUrl: page.url, kind: 'social', mime, image: response.body.toString('base64') } } catch { /* Try the next social image, then screenshot. */ }
  }
  if (!await allowScreenshot()) return empty
  // Fixed service endpoint; only validated public target URLs are sent to the provider.
  const screenshot = new URL('https://image.thum.io/get/noanimate/width/600/crop/630/')
  screenshot.searchParams.set('url', page.url)
  try { const response = await fetcher(screenshot.href, signal); const mime = rasterMime(response); if (mime) return { siteUrl: page.url, kind: 'screenshot', mime, image: response.body.toString('base64') } } catch { /* Keep the project card when screenshots are unavailable. */ }
  return empty
}
