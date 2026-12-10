import type { Highlight } from './journey'
import { videoId } from './journey'
import type { Rewind } from './types'
import type { Personal } from './personal'
import { prepareTrack } from './artwork'
import { drawFrame, VIDEO, videoScene } from './videoScene'
import type { VideoArt } from './videoScene'
import { renderSound } from './videoSound'

const BITRATE = 6_000_000
let supported: Promise<boolean> | undefined
export function canMakeVideo() { return supported ??= checkSupport().catch(() => false) }
async function checkSupport(): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined' || typeof CanvasRenderingContext2D.prototype.roundRect !== 'function') return false
  const { canEncodeVideo } = await import('mediabunny')
  return canEncodeVideo('avc', { width: VIDEO.width, height: VIDEO.height, bitrate: BITRATE }).catch(() => false)
}
async function decode(url: string): Promise<{ image: HTMLImageElement; width: number; height: number }> {
  const image = new Image(); image.src = url; await image.decode()
  return { image, width: image.naturalWidth, height: image.naturalHeight }
}
async function within<T>(task: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  return Promise.race([task, new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), ms) })]).catch(() => null).finally(() => clearTimeout(timer))
}
/** YouTube images are fetched as CORS blobs: drawing a plain cross-origin image would make the canvas unreadable. */
async function loadArt(slug: string, item: Highlight, urls: string[], signal: AbortSignal): Promise<VideoArt | null> {
  if (item.source === 'youtube') {
    const id = videoId(item)
    // Largest first: the thumbnails used on screen are too small for a 1080-wide frame.
    for (const size of id ? ['maxresdefault', 'sddefault', 'mqdefault'] : []) {
      const response = await fetch(`https://i.ytimg.com/vi/${id}/${size}.jpg`, { cache: 'no-store', signal }).catch(() => null)
      if (!response?.ok) continue
      const url = URL.createObjectURL(await response.blob()); urls.push(url)
      return decode(url)
    }
    return null
  }
  const art = await prepareTrack(slug, item)
  if (!art) return null
  const credit = art.siteUrl ? `${art.kind === 'screenshot' ? 'Screenshot of' : 'Social preview from'} ${new URL(art.siteUrl).hostname}` : undefined
  return { ...await decode(art.imageUrl), credit }
}
async function loadFonts(text: string) {
  await Promise.all(["800 40px 'Archivo Variable'", "600 40px 'Archivo Variable'", "600 40px 'Playpen Sans'", "700 40px 'JetBrains Mono'", "500 40px 'JetBrains Mono'"].map(font => document.fonts.load(font, text).catch(() => [])))
}
export interface VideoProgress { stage: 'artwork' | 'recording'; done: number }

/** Renders and encodes the tape in this browser. Nothing is uploaded. Rejects with AbortError when cancelled. */
export async function makeVideo(rewind: Rewind, selected: string[], personal: Personal, sound: boolean, signal: AbortSignal, onProgress: (progress: VideoProgress) => void): Promise<File> {
  const urls: string[] = []
  onProgress({ stage: 'artwork', done: 0 })
  try {
    const { AudioBufferSource, BufferTarget, canEncodeAudio, CanvasSource, Mp4OutputFormat, Output } = await import('mediabunny')
    const { tracks } = videoScene(rewind, selected)
    const loaded = await Promise.all(tracks.map(async item => [item.id, await within(loadArt(rewind.slug, item, urls, signal), 20_000)] as const))
    const scene = videoScene(rewind, selected, Object.fromEntries(loaded), personal)
    await within(loadFonts(`${rewind.displayName} ${personal.title} ${Object.values(personal.notes).join(' ')} ${tracks.map(t => t.title).join(' ')} 0123456789 ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz`), 8000)
    signal.throwIfAborted()
    const canvas = document.createElement('canvas'); canvas.width = VIDEO.width; canvas.height = VIDEO.height
    const ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) throw new Error('This browser could not start the recording.')
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
    const source = new CanvasSource(canvas, { codec: 'avc', bitrate: BITRATE, keyFrameInterval: 2 })
    output.addVideoTrack(source, { frameRate: VIDEO.fps })
    let track: InstanceType<typeof AudioBufferSource> | undefined
    if (sound) {
      // Safari before 26 cannot write AAC itself, so it alone downloads a small encoder.
      if (!await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: 48_000, bitrate: 160_000 })) (await import('@mediabunny/aac-encoder')).registerAacEncoder()
      track = new AudioBufferSource({ codec: 'aac', bitrate: 160_000 }); output.addAudioTrack(track)
    }
    try {
      const soundtrack = track && await renderSound(scene)
      await output.start()
      if (track && soundtrack) { await track.add(soundtrack); track.close() }
      const frames = Math.round(scene.duration * VIDEO.fps)
      for (let i = 0; i < frames; i++) {
        signal.throwIfAborted()
        drawFrame(ctx, scene, i / VIDEO.fps)
        await source.add(i / VIDEO.fps, 1 / VIDEO.fps)
        if (i % 10 === 0) { onProgress({ stage: 'recording', done: i / frames }); await new Promise(resolve => setTimeout(resolve)) }
      }
      await output.finalize()
      signal.throwIfAborted()
    } catch (error) { if (output.state !== 'finalized') await output.cancel().catch(() => {}); throw error }
    onProgress({ stage: 'recording', done: 1 })
    const name = rewind.displayName.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50)
    return new File([output.target.buffer!], `shipped-it-${rewind.year}${name ? `-${name}` : ''}.mp4`, { type: 'video/mp4' })
  } finally { for (const url of urls) URL.revokeObjectURL(url) }
}
