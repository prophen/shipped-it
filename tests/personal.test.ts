import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { allHighlights, defaultFavorites, journeyLink, shareImagePath, sharedPicks, tapeTracks } from '../src/lib/journey.ts'
import { cleanText, isPlayHash, MAX_NOTE, MAX_TITLE, personalLink, PLAIN, readLook, readWords, SHELLS, STICKERS } from '../src/lib/personal.ts'
import type { Personal } from '../src/lib/personal.ts'
import { ShareCard } from '../src/components/ShareCard.tsx'
import { sampleRewind } from '../netlify/lib/publicRewind.ts'
import { renderOg } from '../netlify/lib/og.ts'
import { storyHtml } from '../netlify/lib/storyHtml.ts'

const rewind = sampleRewind(), picks = defaultFavorites(rewind), items = allHighlights(rewind)
const personal: Personal = { shell: 'mint', sticker: 'boat', title: 'Songs & “finished” #things?', notes: { [picks[0]]: 'First one & still proud = 100% 🌱', [picks[3]]: 'Why not?' } }
const link = personalLink(journeyLink('https://example.test', rewind.slug, picks), picks, personal)

test('a decorated link restores the same picks, look, title and notes', () => {
  const url = new URL(link)
  assert.deepEqual(sharedPicks(rewind, url.search), picks)
  assert.deepEqual({ ...readLook(url.search), ...readWords(items, url.hash) }, personal)
  assert.ok(isPlayHash(url.hash) && isPlayHash('#journey') && !isPlayHash('#journeyman') && !isPlayHash(''))
  assert.equal(personalLink(journeyLink('https://example.test', rewind.slug, picks), picks, PLAIN), journeyLink('https://example.test', rewind.slug, picks))
})
test('free text never reaches the server, its metadata or the share image address', () => {
  const url = new URL(link), sent = url.pathname + url.search
  const html = storyHtml('<head><title>x</title></head>', rewind, 'https://example.test', sharedPicks(rewind, url.search), readLook(url.search))
  for (const words of ['Songs', 'finished', 'proud', 'Why']) for (const place of [decodeURIComponent(sent), html, shareImagePath(rewind.slug, picks, personal)]) assert.ok(!place.includes(words), words)
  assert.ok(html.includes('shell=mint&amp;sticker=boat'))
})
test('tampered links fall back safely', () => {
  assert.deepEqual(readLook('?shell=url(evil)&sticker=__proto__'), { shell: 'ink', sticker: null })
  assert.deepEqual(readLook('?shell=constructor&sticker=toString'), { shell: 'ink', sticker: null })
  const words = readWords(items, `#journey?${new URLSearchParams([['title', `a‮b\n${'x'.repeat(90)}`], ['note', 'github:someone/else hi'], ['note', 'nospace'], ['note', `${picks[0]} ${'🌱'.repeat(300)}`]])}`)
  assert.deepEqual(Object.keys(words.notes), [picks[0]])
  assert.equal([...words.notes[picks[0]]].length, MAX_NOTE)
  assert.ok([...words.title].length <= MAX_TITLE && words.title.startsWith('ab x'))
  assert.deepEqual(readWords(items, '#other?title=hi'), { title: '', notes: {} })
  assert.equal(cleanText('  a \t b​ ', 10), 'a b')
})
test('every shell and sticker draws on the share image', async () => {
  const plain = await renderOg(rewind, picks)
  for (const shell of Object.keys(SHELLS) as Personal['shell'][]) {
    const markup = renderToStaticMarkup(ShareCard({ rewind, tracks: tapeTracks(rewind, picks), look: { shell, sticker: null } }))
    assert.ok(markup.includes(SHELLS[shell].shell))
  }
  for (const sticker of Object.keys(STICKERS) as NonNullable<Personal['sticker']>[]) assert.notDeepEqual(await renderOg(rewind, picks, { shell: 'ink', sticker }), plain)
})
