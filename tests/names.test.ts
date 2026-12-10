import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sourceName, UNNAMED } from '../src/lib/names.ts'
import { normalizeSource } from '../netlify/lib/input.ts'

test('a blank display name falls back to the handle on whichever source was given', () => {
  assert.equal(sourceName({ github: 'prophen', youtube: '@other' }), 'prophen')
  assert.equal(sourceName({ substack: 'https://nikema.substack.com' }), 'nikema')
  assert.equal(sourceName({ youtube: '@nikemaprophet' }), 'nikemaprophet')
  assert.equal(sourceName({ substack: 'https://nikema.substack.com', youtube: 'UCLl84JDMxsQx0yqSBsKE78Q' }), 'nikema')
  assert.equal(sourceName({ youtube: 'UCLl84JDMxsQx0yqSBsKE78Q' }), UNNAMED)
  assert.equal(sourceName({}), UNNAMED)
})
test('the name shown while waiting matches the one that gets saved', () => {
  for (const [source, typed] of [['github', 'https://github.com/prophen/'], ['substack', 'nikema.substack.com/feed'], ['substack', 'https://nikema.substack.com/'], ['youtube', 'https://www.youtube.com/@nikemaprophet/'], ['youtube', 'https://youtube.com/channel/UCLl84JDMxsQx0yqSBsKE78Q']] as const)
    assert.equal(sourceName({ [source]: typed }), sourceName({ [source]: normalizeSource(source, typed) }), typed)
})
