import type { FactSheet } from '../../src/lib/types.ts'
// Full selection catalogs belong in storage and the picker, never in the AI prompt.
export function narrativeFacts(facts: FactSheet): FactSheet {
  return { ...facts, sources: facts.sources.map(({ catalog: _catalog, ...summary }) => summary) }
}
