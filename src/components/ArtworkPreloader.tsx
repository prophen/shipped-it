import { useEffect } from 'react'
import type { Highlight } from '../lib/journey'
import { prepareTrack } from '../lib/artwork'
export default function ArtworkPreloader({ slug, tracks }: { slug: string; tracks: Highlight[] }) {
  useEffect(() => { for (const item of tracks) void prepareTrack(slug, item) }, [slug, tracks])
  return null
}
