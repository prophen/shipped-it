export const YEAR = 2026
export type Source = 'github' | 'substack' | 'youtube'
export type Sources = Partial<Record<Source, string>>
export interface ArchiveImport { source: Source; publicOnly: true; items: { title: string; date: string; url: string }[] }
export interface GenerateInput { sources: Sources; displayName?: string; imports?: ArchiveImport[] }
export interface FactItem { id: string; title: string; url: string; date: string; description?: string; language?: string }
export interface Coverage {
  count: number; oldest: string | null; newest: string | null; truncated: boolean
  note: string
  completeness?: 'complete' | 'partial' | 'imported'
  scope?: string; method?: string; periodStart?: string; periodEnd?: string; highlightsTruncated?: boolean
}
export interface SourceFacts {
  catalog?: FactItem[]; source: Source; status: 'ok' | 'error'; items: FactItem[]; coverage: Coverage
  monthlyCounts?: Record<string, number>; monthlyMeasure?: 'items' | 'commits'
  commits?: { count: number; reposChecked: number; reposFailed: number; truncated: boolean }
}
export interface FactSheet { year: number; collectionVersion?: number; sources: SourceFacts[] }
export interface Narrative {
  headline: string; stats: { label: string; value: number; sourceIds: string[] }[]
  screens: { source: Source; line: string }[]; cardLine: string; sourceIds: string[]
}
export interface Rewind {
  sample?: boolean; slug: string; year: number; displayName: string; sources: Sources
  factSheet: FactSheet; narrative: Narrative; model: string | null
  status: 'ready' | 'fallback'; createdAt: string
}
export interface GenerateResult { slug: string; deleteToken?: string; rewind: Rewind; reused: boolean }
