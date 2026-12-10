import satori from 'satori'
import { Resvg, initWasm } from '@resvg/resvg-wasm'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { ShareCard } from '../../src/components/ShareCard.tsx'
import type { Rewind } from '../../src/lib/types.ts'
import type { Look } from '../../src/lib/personal.ts'
import { tapeTracks } from '../../src/lib/journey.ts'

// The same faces the app loads via @fontsource (src/index.css), bundled as static WOFF in public/fonts
// (Satori cannot read WOFF2 or variable fonts). latin-ext files cover accented display names and headlines.
const FONT_FILES = [
  { name: 'Archivo', weight: 600, file: 'archivo-latin-600-normal.woff' },
  { name: 'Archivo', weight: 600, file: 'archivo-latin-ext-600-normal.woff' },
  { name: 'Archivo', weight: 800, file: 'archivo-latin-800-normal.woff' },
  { name: 'Archivo', weight: 800, file: 'archivo-latin-ext-800-normal.woff' },
  { name: 'Playpen Sans', weight: 600, file: 'playpen-sans-latin-600-normal.woff' },
  { name: 'Playpen Sans', weight: 600, file: 'playpen-sans-latin-ext-600-normal.woff' },
] as const
type Font = { name: string; data: Buffer; weight: 600 | 800; style: 'normal' }

let renderer: Promise<void> | undefined
let fonts: Promise<Font[]> | undefined
export async function renderOg(rewind: Rewind, picks: string[] = [], look?: Look): Promise<Uint8Array<ArrayBuffer>> {
  await (renderer ??= readFile(resolve('node_modules/@resvg/resvg-wasm/index_bg.wasm')).then(bytes => initWasm(bytes)))
  const loaded = await (fonts ??= Promise.all(FONT_FILES.map(async f => ({ name: f.name, weight: f.weight, style: 'normal' as const, data: await readFile(resolve('public/fonts', f.file)) }))))
  const svg = await satori(ShareCard({ rewind, tracks: tapeTracks(rewind, picks), look }), { width: 1200, height: 630, fonts: loaded })
  const resvg = new Resvg(svg)
  const rendered = resvg.render()
  try { return new Uint8Array(rendered.asPng()) } finally { rendered.free(); resvg.free() }
}
