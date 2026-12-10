import { test } from 'node:test'
import assert from 'node:assert/strict'
import { candidateUrl, discoverSites, socialImages, makeSitePreview } from '../netlify/lib/sitePreview.ts'
import { publicAddress, publicUrl, safePublicFetch } from '../netlify/lib/safePublicFetch.ts'
import type { PublicFetcher } from '../netlify/lib/sitePreview.ts'
const png = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])

test('preview fetch rejects private, local, reserved and disguised network destinations', async () => {
  for (const address of ['127.0.0.1','10.0.0.1','169.254.169.254','192.168.1.1','172.16.0.1','100.64.0.1','0.0.0.0','224.0.0.1','::1','::ffff:127.0.0.1','fc00::1','fe80::1','2001:db8::1']) assert.equal(publicAddress(address), false, address)
  assert.equal(publicAddress('8.8.8.8'), true)
  for (const url of ['http://example.com','https://localhost','https://127.1','https://0x7f000001','https://[::1]','https://metadata.google.internal','https://user:pass@example.com','https://example.com:8443','file:///etc/passwd']) assert.throws(() => publicUrl(url), url)
  await assert.rejects(safePublicFetch('https://127.0.0.1', AbortSignal.timeout(100)))
})
test('repo site discovery prefers website then description, deduplicates, strips query tokens and ignores badge links', () => {
  const sites = discoverSites('https://demo.example.com/?token=secret', 'Try https://demo.example.com/ and https://other.example.com.', '[Docs](https://docs.example.com) [Live demo](https://live.example.com) [badge](https://img.shields.io/test.svg)')
  assert.deepEqual(sites.map(s => s.url), ['https://demo.example.com/','https://other.example.com/','https://live.example.com/','https://docs.example.com/'])
  assert.equal(candidateUrl('https://127.0.0.1'), null)
  assert.equal(candidateUrl('https://github.com/owner/repo'), null)
  assert.equal(sites[0].source, 'website')
})
test('social metadata supports relative/entity-encoded URLs and rejects active or private image references', () => {
  const images = socialImages('<meta content="/card.png?a=1&amp;b=2" property="og:image"><meta name="twitter:image" content="https://cdn.example.com/card.jpg"><meta property="og:image" content="https://127.0.0.1/secret"><meta property="og:image" content="data:image/svg+xml,hi">', 'https://demo.example.com/')
  assert.deepEqual(images, ['https://demo.example.com/card.png?a=1&b=2','https://cdn.example.com/card.jpg'])
})
test('social raster is preferred, HTML masquerading as image is rejected, screenshot fallback is bounded by quota', async () => {
  const calls: string[] = []
  let badImage = false, screenshots = 0
  const fetcher: PublicFetcher = async url => {
    calls.push(url)
    if (url.includes('image.thum.io')) { screenshots++; return { url, status:200, contentType:'image/png', body:png } }
    if (url.endsWith('card.png')) return { url, status:200, contentType:'image/png', body:badImage ? Buffer.from('<script>malicious</script>') : png }
    return { url, status:200, contentType:'text/html', body:Buffer.from('<meta property="og:image" content="/card.png">') }
  }
  const social = await makeSitePreview('https://demo.example.com/', 'auto', AbortSignal.timeout(1000), fetcher, async () => true)
  assert.equal(social.kind, 'social'); assert.equal(screenshots, 0)
  badImage = true
  assert.equal((await makeSitePreview('https://demo.example.com/', 'auto', AbortSignal.timeout(1000), fetcher, async () => true)).kind, 'screenshot')
  assert.equal(screenshots, 1)
  assert.equal((await makeSitePreview('https://demo.example.com/', 'auto', AbortSignal.timeout(1000), fetcher, async () => false)).kind, 'none')
  assert.equal(screenshots, 1)
  assert.ok(calls.some(url => url.startsWith('https://image.thum.io/get/')))
})

test('native app release pages are valid destinations but API endpoints and ordinary repo links are not', () => {
  assert.equal(candidateUrl('https://github.com/prophen/pastebot-remix/releases/tag/v0.5.0'), 'https://github.com/prophen/pastebot-remix/releases/tag/v0.5.0')
  assert.equal(candidateUrl('https://github.com/prophen/pastebot-remix'), null)
  assert.equal(candidateUrl('https://dot-md.app.space/api/public/search'), null)
  assert.deepEqual(discoverSites('https://dotmd.page', null, '[API](https://dot-md.app.space/api/public/search)'), [{url:'https://dotmd.page/',source:'website'}])
})
