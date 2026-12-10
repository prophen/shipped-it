import type { Rewind } from '../../src/lib/types.ts'
import { coverageLabel } from '../../src/lib/story.ts'
import { lookParams, PLAIN } from '../../src/lib/personal.ts'
import type { Look } from '../../src/lib/personal.ts'
import { journeyLink, shareImagePath, tapeTracks } from '../../src/lib/journey.ts'
export function escapeHtml(value: string) { return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!) }
export function storyHtml(template: string, rewind: Rewind, origin: string, picks: string[] = [], look: Look = PLAIN): string {
  const title = `${rewind.sample ? 'Sample · ' : ''}${rewind.displayName} · Shipped It ${rewind.year}`
  const tracks = tapeTracks(rewind, picks), list = tracks.map(t => t.title).join(', ')
  const description = tracks.length ? `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}: ${list.length > 140 ? `${list.slice(0, 139).trimEnd()}…` : list}. ${coverageLabel(rewind)}` : `${rewind.narrative.headline} ${coverageLabel(rewind)}`
  const canonical = `${origin}/r/${rewind.slug}`, image = `${origin}${shareImagePath(rewind.slug, picks, look)}`
  // Some sites re-read og:url instead of the pasted link, so it has to name the same tape.
  const shared = new URL(picks.length ? journeyLink(origin, rewind.slug, picks) : canonical); shared.hash = ''
  for (const [key, value] of lookParams(look)) shared.searchParams.set(key, value)
  const page = shared.href
  const alt = tracks.length ? `A cassette labelled ${rewind.displayName}, with its track list: ${list}` : `A cassette labelled ${rewind.displayName}, with ${rewind.year} totals`
  // The template carries the home page's tags, and crawlers take the first one they meet, so those go first.
  const bare = template.replace(/[ \t]*<meta (?:name="(?:description|twitter:[^"]*)"|property="og:(?!site_name)[^"]*")[^>]*>\n?/g, '')
  return bare.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`).replace('</head>', `
<meta name="description" content="${escapeHtml(description)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:url" content="${escapeHtml(page)}" />
<meta property="og:image" content="${escapeHtml(image)}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${escapeHtml(alt)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="${escapeHtml(image)}" />
<link rel="canonical" href="${escapeHtml(canonical)}" />
</head>`)
}
