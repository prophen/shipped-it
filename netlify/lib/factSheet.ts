import { narrativeFacts } from './narrativeFacts.ts'
import { importFacts } from './imports.ts'
import { COLLECTION_VERSION, PERIOD_START, periodEnd } from './coverage.ts'
import { YEAR } from '../../src/lib/types.ts'
import type { FactSheet, GenerateInput, Source, SourceFacts } from '../../src/lib/types.ts'
import { github } from './sources/github.ts'
import { substack } from './sources/substack.ts'
import { youtube } from './sources/youtube.ts'
const adapters = { github, substack, youtube }
export async function buildFactSheet(input: GenerateInput): Promise<FactSheet> {
  const sources = await Promise.all((Object.entries(input.sources) as [Source, string][]).map(async ([source, value]): Promise<SourceFacts> => {
    const imported = input.imports?.find(a => a.source === source)
    if (imported) return importFacts(imported)
    try { return await adapters[source](value, AbortSignal.timeout(40_000)) }
    catch { return { source, status: 'error', items: [], coverage: { count: 0, oldest: null, newest: null, truncated: true, completeness: 'partial', periodStart: PERIOD_START, periodEnd: periodEnd(), note: "We couldn't read this public feed. It may be unavailable or rate-limited; no activity has been inferred." } } }
  }))
  const sheet: FactSheet = { year: YEAR, collectionVersion: COLLECTION_VERSION, sources }
  // Bound the model-facing summary. The full repo catalog is retained for selection,
  // excluded from the model prompt, and never shortened by this summary budget.
  while (JSON.stringify(narrativeFacts(sheet)).length > 14_000) {
    const largest = [...sources].sort((a, b) => JSON.stringify(b.items).length - JSON.stringify(a.items).length)[0]
    if (!largest?.items.length) break
    largest.items.pop()
    largest.coverage.highlightsTruncated = true
    if (!largest.coverage.note.includes('Title list')) largest.coverage.note += ' Title list shortened to fit the fact sheet.'
  }
  return sheet
}
