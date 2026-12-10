// Redraws the static brand images in public/: the home page's social preview and the raster favicons.
// Run `npm run brand` after changing the home headline, the cassette or public/icon.svg, and commit the results.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import Cassette from '../src/components/Cassette.tsx'

const font = async (family: string, file: string, weight: string, extra = '') =>
  `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${(await readFile(`node_modules/${file}`)).toString('base64')}) format('woff2');font-weight:${weight};${extra}}`
const fonts = (await Promise.all([
  font('Archivo Variable', '@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2', '100 900', 'font-stretch:62% 125%;'),
  font('Playpen Sans', '@fontsource/playpen-sans/files/playpen-sans-latin-600-normal.woff2', '600'),
  font('JetBrains Mono', '@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2', '500'),
])).join('')
const base = (await readFile('src/index.css', 'utf8')).replace(/@import[^;]+;/g, ''), app = await readFile('src/App.css', 'utf8')
const icon = await readFile('public/icon.svg', 'utf8')
const tape = renderToStaticMarkup(h(Cassette, { name: 'What I shipped', year: 2026, large: true, progress: 0.3, look: { shell: 'ink', sticker: 'star' } }))

const social = `<!doctype html><style>${fonts}${base}${app}
body{width:1200px;height:630px;overflow:hidden;position:relative}
.panel{position:absolute;inset:0 0 0 780px;background:var(--cob)}
.mark{position:absolute;left:64px;top:56px;display:flex;align-items:center;gap:16px;font-size:34px;font-weight:800;letter-spacing:-.02em;line-height:1}
.mark svg{width:52px;height:52px}.mark span{font-weight:600;color:var(--mute)}
h1{position:absolute;left:62px;top:162px;margin:0;font-size:92px;line-height:1;white-space:nowrap}
.sources{position:absolute;left:64px;bottom:56px;margin:0;font-size:29px;line-height:1.3;font-weight:600;color:var(--mute)}
.tape{position:absolute;left:690px;top:168px;width:360px;transform:scale(1.28) rotate(-5deg);transform-origin:0 0}
</style><div class="panel"></div>
<div class="mark">${icon}<div>Shipped It <span>2026</span></div></div>
<h1>You put it<br>out there.<br><em>Keep the proof.</em></h1>
<p class="sources">Your public GitHub, Substack and YouTube,<br>on one tape.</p>
<div class="tape">${tape}</div>`

const browser = await chromium.launch()
async function shoot(html: string, width: number, height: number) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  const png = await page.screenshot({ omitBackground: true })
  await page.close()
  return png
}
const iconPage = (svg: string) => `<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`
try {
  await writeFile('public/social-preview.png', await shoot(social, 1200, 630))
  // iOS rounds the corners itself and fills transparency with black, so this one is a plain full-bleed square.
  const bleed = icon.replace(/<rect[^>]+>/, '<rect width="64" height="64" fill="#ffd12e"/>')
  await writeFile('public/apple-touch-icon.png', await shoot(iconPage(bleed), 180, 180))
  // An .ico is a small directory followed by ordinary PNGs.
  const sizes = [16, 32, 48], pngs = []
  for (const size of sizes) pngs.push(await shoot(iconPage(icon), size, size))
  const head = Buffer.alloc(6 + 16 * sizes.length)
  head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4)
  let offset = head.length
  sizes.forEach((size, i) => {
    const at = 6 + 16 * i
    head[at] = size; head[at + 1] = size
    head.writeUInt16LE(1, at + 4); head.writeUInt16LE(32, at + 6)
    head.writeUInt32LE(pngs[i].length, at + 8); head.writeUInt32LE(offset, at + 12)
    offset += pngs[i].length
  })
  await writeFile('public/favicon.ico', Buffer.concat([head, ...pngs]))
} finally { await browser.close() }
