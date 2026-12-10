import type { Source } from '../lib/types'
const letters: Record<Source, string> = { github: 'R', substack: 'P', youtube: 'V' }
/** Decorative source badge. Always paired with a text label, so it is hidden from assistive tech. */
export default function SourceIcon({ source }: { source: Source }) {
  return <span className={`source-icon icon-${source}`} aria-hidden="true">{letters[source]}</span>
}
