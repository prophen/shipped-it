import Papa from 'papaparse'
import type { ArchiveImport, Source } from './types'
// Parse in the browser: only public title/date/url metadata is sent to the server.
// Native exports can include subscribers or private drafts; reject extra columns.
export function parseArchiveFile(text: string, filename: string, source: Source): ArchiveImport {
  if (new TextEncoder().encode(text).length > 2_000_000) throw new Error('Keep each metadata file below 2 MB.')
  let records: unknown
  if (filename.toLowerCase().endsWith('.json')) records = JSON.parse(text)
  else {
    const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: 'greedy', transformHeader: h => h.trim().toLowerCase() })
    if (result.errors.length) throw new Error('Could not read CSV. Use the downloadable template.')
    records = result.data
  }
  if (!Array.isArray(records) || records.length > 5000) throw new Error('Use an array/CSV of at most 5,000 public items.')
  const items = records.map(record => {
    if (!record || typeof record !== 'object' || Object.keys(record).sort().join(',') !== 'date,title,url') throw new Error('Include only the title, date, and url columns. Do not upload subscriber data, draft bodies, or private content.')
    const { title, date, url } = record
    if (typeof title !== 'string' || typeof date !== 'string' || typeof url !== 'string') throw new Error('Each item needs a text title, ISO date, and public URL.')
    return { title: title.trim(), date: date.trim(), url: url.trim() }
  })
  return { source, items, publicOnly: true }
}
