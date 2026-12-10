import type { Sources } from './types'
export const UNNAMED = 'Your public year'
/** The name for a tape whose maker left Display name blank: their handle on the first source they added. Accepts a saved source or whatever was typed. */
export function sourceName(sources: Sources): string {
  for (const raw of [sources.github, sources.substack, sources.youtube]) {
    const name = (raw ?? '').trim().replace(/^https?:\/\//i, '').replace(/^(www\.)?(github|youtube)\.com\/(channel\/)?/i, '').replace(/\.substack\.com(\/.*)?$/i, '').replace(/^@|\/+$/g, '')
    // A bare channel ID means nothing to a reader.
    if (name && !/^UC[\w-]{22}$/.test(name)) return name
  }
  return UNNAMED
}
