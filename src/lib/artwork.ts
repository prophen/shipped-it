import type { Highlight } from './journey'
import { videoId } from './journey'
export interface Artwork { imageUrl: string; siteUrl?: string; kind?: string }
const requests = new Map<string, Promise<unknown>>()
const images = new Map<string, Promise<string>>()
const tracks = new Map<string, Promise<Artwork | null>>()
const ready = new Map<string, Artwork | null>()
function requestKey(path: string) {
  const url = new URL(path, window.location.origin)
  if (url.searchParams.get('mode') === 'auto') url.searchParams.delete('mode')
  url.searchParams.sort()
  return url.pathname + url.search
}
/** Keep decoded images alive for this visit; same-origin no-store image endpoints become reusable blobs. */
async function loadImage(url: string): Promise<string> {
  if (images.has(url)) return images.get(url)!
  const task = (async () => {
    let src = url
    if (url.startsWith('/api/')) {
      const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
      if (!response.ok) throw new Error('Image unavailable')
      src = URL.createObjectURL(await response.blob())
    }
    try {
      await new Promise<void>((resolve, reject) => {
        const image = new Image()
        const timer = setTimeout(() => { image.src = ''; reject(new Error('Image timed out')) }, 15_000)
        image.onload = () => { void image.decode().then(() => { clearTimeout(timer); resolve() }, () => { clearTimeout(timer); reject(new Error('Image decode failed')) }) }
        image.onerror = () => { clearTimeout(timer); reject(new Error('Image unavailable')) }
        image.src = src
      })
      return src
    } catch (error) { if (src.startsWith('blob:')) URL.revokeObjectURL(src); throw error }
  })()
  images.set(url, task)
  return task
}
/** Shared by crate cards and playback. One metadata request and one image download per URL per visit. */
export function readPreview<T>(path: string): Promise<T> {
  const key = requestKey(path)
  if (!requests.has(key)) requests.set(key, (async () => {
    const signal = AbortSignal.timeout(35_000)
    for (let attempt = 0; attempt < 5; attempt++) {
      const response = await fetch(key, { signal })
      if (!response.ok) throw new Error('Preview unavailable')
      const data = await response.json()
      if (data.pending) { await new Promise(resolve => setTimeout(resolve, 2500)); continue }
      if (data.imageUrl) {
        try { data.imageUrl = await loadImage(data.imageUrl) } catch { data.imageUrl = null; data.kind = 'none' }
      }
      return data
    }
    throw new Error('Preview still pending')
  })())
  return requests.get(key)! as Promise<T>
}
const trackKey = (slug: string, item: Highlight) => `${slug}:${item.id}`
export function prepareTrack(slug: string, item: Highlight): Promise<Artwork | null> {
  const key = trackKey(slug, item)
  if (!tracks.has(key)) {
    const task = (async (): Promise<Artwork | null> => {
      if (item.source === 'youtube') {
        const id = videoId(item)
        return id ? { imageUrl: await loadImage(`https://i.ytimg.com/vi/${id}/mqdefault.jpg`) } : null
      }
      const endpoint = item.source === 'github' ? 'site-preview' : 'article-preview'
      const result = await readPreview<Artwork>(`/api/${endpoint}?${new URLSearchParams({ slug, item: item.id })}`)
      return result.imageUrl ? result : null
    })().catch(() => null).then(result => { ready.set(key, result); return result })
    tracks.set(key, task)
  }
  return tracks.get(key)!
}
export function artworkSnapshot(slug: string, items: Highlight[]): Record<string, Artwork | null> {
  return Object.fromEntries(items.map(item => [item.id, ready.get(trackKey(slug, item)) ?? null]))
}
export function allArtworkSettled(slug: string, items: Highlight[]) { return items.every(item => ready.has(trackKey(slug, item))) }
