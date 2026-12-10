import type { Rewind } from '../../src/lib/types.ts'
import { coverageLabel } from '../../src/lib/story.ts'
export function escapeHtml(value: string) { return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!) }
export function storyHtml(template: string, rewind: Rewind, origin: string): string {
  const title = `${rewind.sample ? 'Sample · ' : ''}${rewind.displayName} · Shipped It ${rewind.year}`
  const description = `${rewind.narrative.headline} ${coverageLabel(rewind)}`
  const page = `${origin}/r/${rewind.slug}`, image = `${origin}/og/${rewind.slug}.png`
  return template.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`).replace('</head>', `
<meta property="og:type" content="website" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:url" content="${escapeHtml(page)}" />
<meta property="og:image" content="${escapeHtml(image)}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:image" content="${escapeHtml(image)}" />
<link rel="canonical" href="${escapeHtml(page)}" />
</head>`)
}
