import { z } from 'zod'
import type { FactItem, SourceFacts } from '../../../src/lib/types.ts'
import { fetchJson, fetchText } from './http.ts'
import { list, parseXml, title } from './feed.ts'
import { collected, inPeriod } from '../coverage.ts'
async function resolveChannel(channel: string, signal: AbortSignal): Promise<string> {
  if (!channel.startsWith('@')) return channel
  const html = await fetchText(`https://www.youtube.com/${encodeURIComponent(channel)}`, signal)
  const match = html.match(/"(?:channelId|externalId)":"(UC[a-zA-Z0-9_-]{22})"/) ?? html.match(/<link[^>]*rel="canonical"[^>]*href="https:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{22})"/)
  if (!match) throw new Error('Could not resolve channel')
  return match[1]
}
const channelsSchema = z.object({ items: z.array(z.object({ contentDetails: z.object({ relatedPlaylists: z.object({ uploads: z.string() }) }) })) })
const playlistSchema = z.object({ nextPageToken: z.string().optional(), items: z.array(z.object({
  snippet: z.object({ title: z.string() }), contentDetails: z.object({ videoId: z.string(), videoPublishedAt: z.string().optional() }),
})) })
export async function youtube(channel: string, signal: AbortSignal): Promise<SourceFacts> {
  const items: FactItem[] = []
  let started = false, complete = false, unavailable = false
  if (process.env.YOUTUBE_API_KEY) {
    const api = async (path: string, params: Record<string, string>) => {
      const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`)
      url.search = new URLSearchParams({ ...params, key: process.env.YOUTUBE_API_KEY! }).toString()
      return fetchJson(url.href, signal)
    }
    try {
      const data = channelsSchema.parse(await api('channels', { part: 'contentDetails', ...(channel.startsWith('@') ? { forHandle: channel } : { id: channel }) }))
      const playlistId = data.items[0]?.contentDetails.relatedPlaylists.uploads
      if (!playlistId) throw new Error('Channel not found')
      let pageToken: string | undefined
      const tokens = new Set<string>()
      for (let page = 0; page < 200 && !signal.aborted; page++) {
        const batch = playlistSchema.parse(await api('playlistItems', { part: 'snippet,contentDetails', playlistId, maxResults: '50', ...(pageToken ? { pageToken } : {}) }))
        started = true
        for (const entry of batch.items) {
          const { videoId, videoPublishedAt } = entry.contentDetails
          if (!videoPublishedAt || !/^[\w-]{11}$/.test(videoId) || !Number.isFinite(Date.parse(videoPublishedAt))) { unavailable = true; continue }
          const date = inPeriod(videoPublishedAt)
          if (date) items.push({ id: `youtube:${videoId}`, title: title(entry.snippet.title), date, url: `https://www.youtube.com/watch?v=${videoId}` })
        }
        // Exhaust uploads; playlist order is not assumed to match publish dates.
        if (!batch.nextPageToken) { complete = !unavailable; break }
        if (tokens.has(batch.nextPageToken) || !batch.items.length) break
        tokens.add(batch.nextPageToken); pageToken = batch.nextPageToken
      }
    } catch { /* Preserve partial pages; never call a stopped scan a complete year. */ }
  }
  if (!started) {
    const id = await resolveChannel(channel, signal)
    const parsed = parseXml(await fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, signal))
    if (parsed.feed === undefined) throw new Error('Not an Atom feed')
    for (const entry of list<Record<string, unknown>>(parsed.feed?.entry)) {
      const date = typeof entry.published === 'string' ? inPeriod(entry.published) : null
      const videoId = entry['yt:videoId']
      if (date && typeof videoId === 'string' && /^[\w-]{11}$/.test(videoId)) items.push({ id: `youtube:${videoId}`, title: title(entry.title), date, url: `https://www.youtube.com/watch?v=${videoId}` })
    }
  }
  return collected('youtube', items, complete, 'public videos in the channel uploads playlist in the requested period', started ? 'youtube-uploads-api' : 'youtube-rss',
    complete ? 'All uploads pages were read using video publication dates.' : 'Full uploads history could not be verified. Automatic full-history collection requires a server-side YouTube Data API key; you can also import public video metadata. RSS is only a partial snapshot.')
}
