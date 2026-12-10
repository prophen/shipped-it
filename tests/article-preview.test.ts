import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeArticlePreview } from '../netlify/lib/articlePreview.ts'
import type { PublicFetcher } from '../netlify/lib/sitePreview.ts'
const png = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82])
test('article previews read bounded public metadata and validated cover bytes, without following article body links', async () => {
  const calls: string[] = []
  const fetcher: PublicFetcher = async url => {
    calls.push(url)
    return url.endsWith('cover.png') ? {url,status:200,contentType:'image/png',body:png} : {url,status:200,contentType:'text/html',body:Buffer.from('<meta property="og:site_name" content="Notes &amp; Letters"><meta property="og:description" content="A real public subtitle."><meta property="og:image" content="/cover.png"><a href="/subscribe">Private content</a>')}
  }
  const result = await makeArticlePreview('https://writer.example/p/post', AbortSignal.timeout(1000), fetcher)
  assert.equal(result.publication,'Notes & Letters'); assert.equal(result.description,'A real public subtitle.'); assert.equal(result.mime,'image/png')
  assert.deepEqual(calls,['https://writer.example/p/post','https://writer.example/cover.png'])
})
test('article previews retain text when covers are invalid, block unsafe metadata URLs, and never screenshot', async () => {
  const calls: string[] = []
  const fetcher: PublicFetcher = async url => {
    calls.push(url)
    return {url,status:200,contentType:'text/html',body:Buffer.from('<meta property="og:description" content="'+ 'x'.repeat(1000) +'"><meta property="og:image" content="https://127.0.0.1/private"><meta name="twitter:image" content="/fake.png">')}
  }
  const result = await makeArticlePreview('https://writer.example/p/post', AbortSignal.timeout(1000), fetcher)
  assert.equal(result.description?.length,240); assert.equal(result.image,undefined)
  assert.deepEqual(calls,['https://writer.example/p/post','https://writer.example/fake.png'])
  const denied: PublicFetcher = async url => ({url,status:403,contentType:'text/html',body:Buffer.from('<meta property="og:description" content="Private">')})
  assert.deepEqual(await makeArticlePreview('https://writer.example/p/post',AbortSignal.timeout(1000),denied),{})
})

test('Substack publication name falls back to article publisher structured metadata', async () => {
  const fetcher: PublicFetcher = async url => ({url,status:200,contentType:'text/html',body:Buffer.from('<script type="application/ld+json">broken</script><script type="application/ld+json">{"@type":"NewsArticle","publisher":{"name":"Workshop letters"}}</script>')})
  const result = await makeArticlePreview('https://writer.example/p/post',AbortSignal.timeout(1000),fetcher)
  assert.equal(result.publication,'Workshop letters'); assert.equal(result.image,undefined)
})
