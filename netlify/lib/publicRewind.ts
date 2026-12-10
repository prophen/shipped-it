import sample from '../../sample/sample-2026.json'
import type { FactSheet, Rewind } from '../../src/lib/types.ts'
import { readRewind } from './db.ts'
import { fallback } from './fallback.ts'
export const SAMPLE_SLUG = 'sample-2026'
export function validSlug(slug: string) { return slug === SAMPLE_SLUG || /^[a-zA-Z0-9_-]{16}$/.test(slug) }
export function sampleRewind(): Rewind {
  const factSheet = sample as FactSheet
  return { slug: SAMPLE_SLUG, year: 2026, displayName: 'Nikema Prophet', sources: { github: 'prophen', substack: 'https://nikema.substack.com', youtube: 'UCLl84JDMxsQx0yqSBsKE78Q' }, factSheet, narrative: fallback(factSheet), model: null, status: 'fallback', sample: true, createdAt: '2026-12-09T07:36:03.325Z' }
}
export async function publicRewind(slug: string): Promise<Rewind | null> {
  if (!validSlug(slug)) return null
  return slug === SAMPLE_SLUG ? sampleRewind() : readRewind(slug)
}
