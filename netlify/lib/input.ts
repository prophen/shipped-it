import { z } from 'zod'
import { importSchema, validateImport } from './imports.ts'
import type { GenerateInput, Source } from '../../src/lib/types.ts'

export class InputError extends Error {}
const schema = z.object({
  github: z.string().trim().max(200).optional(),
  substack: z.string().trim().max(200).optional(),
  youtube: z.string().trim().max(200).optional(),
  imports: z.array(importSchema).max(3).optional(),
  displayName: z.string().trim().min(1).max(80).optional(),
}).strict()
const username = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i
const channelId = /^UC[a-zA-Z0-9_-]{22}$/
const handle = /^@[\p{L}\p{N}_.-]{3,30}$/u
function url(raw: string): URL {
  let parsed: URL
  try { parsed = new URL(raw.includes('://') ? raw : `https://${raw}`) }
  catch { throw new InputError('Enter a valid public profile URL.') }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) {
    throw new InputError('Use an HTTPS profile URL without credentials, ports, query parameters, or fragments.')
  }
  return parsed
}
export function normalizeSource(source: Source, raw: string): string {
  if (source === 'github') {
    let name = raw
    if (!username.test(raw)) {
      const parsed = url(raw)
      if (parsed.hostname !== 'github.com' || !/^\/[^/]+\/?$/.test(parsed.pathname)) throw new InputError('Use a GitHub username or profile URL.')
      name = parsed.pathname.replace(/^\/|\/$/g, '')
    }
    if (!username.test(name) || name.includes('--')) throw new InputError('Enter a valid GitHub username.')
    return name.toLowerCase()
  }
  if (source === 'substack') {
    const parsed = url(raw)
    if (!/^[a-z\d](?:[a-z\d-]*[a-z\d])?\.substack\.com$/.test(parsed.hostname) || !['', '/', '/feed', '/feed/'].includes(parsed.pathname)) {
      throw new InputError('Use a publication.substack.com URL.')
    }
    return `https://${parsed.hostname}`
  }
  if (channelId.test(raw) || handle.test(raw)) return raw
  const parsed = url(raw)
  if (!['youtube.com', 'www.youtube.com'].includes(parsed.hostname)) throw new InputError('Use a YouTube channel URL or @handle.')
  const path = parsed.pathname.replace(/\/$/, '')
  const id = path.startsWith('/channel/') ? path.slice(9) : path.slice(1)
  if (!channelId.test(id) && !handle.test(id)) throw new InputError('Use a YouTube /channel/UC… URL or @handle.')
  return id
}
export function parseInput(body: unknown): GenerateInput {
  const result = schema.safeParse(body)
  if (!result.success) throw new InputError('Check your inputs: links must be text, display name is at most 80 characters, and archives must contain at most 5,000 public title/date/url records per source.')
  const sources: GenerateInput['sources'] = {}
  for (const source of ['github', 'substack', 'youtube'] as const) {
    const value = result.data[source]
    if (value) sources[source] = normalizeSource(source, value)
  }
  if (!Object.keys(sources).length) throw new InputError('Add at least one public GitHub, Substack, or YouTube profile.')
  const imports = result.data.imports
  if (imports && new Set(imports.map(a => a.source)).size !== imports.length) throw new InputError('Use one archive per source.')
  try {
    const normalized = imports?.map(a => validateImport(a, sources)).sort((a, b) => a.source.localeCompare(b.source))
    return { sources, displayName: result.data.displayName, ...(normalized?.length ? { imports: normalized } : {}) }
  } catch (error) { throw new InputError(error instanceof Error ? error.message : 'Invalid public archive.') }
}
