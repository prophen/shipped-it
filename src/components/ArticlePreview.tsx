import { readPreview } from '../lib/artwork'
import { useEffect, useRef, useState } from 'react'
import type { FactItem } from '../lib/types'
import { shortDate } from '../lib/journey'
import './ArticlePreview.css'
interface Preview { publication?: string | null; description?: string | null; imageUrl?: string | null; pending?: boolean }
export default function ArticlePreview({ slug, item, variant, children }: { slug: string; item: FactItem; variant: 'card' | 'art'; children?: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(variant === 'art')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [failed, setFailed] = useState(false)
  const [ended, setEnded] = useState(false)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (visible || !root.current) return
    const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setVisible(true); observer.disconnect() } }, { rootMargin: '120px' })
    observer.observe(root.current)
    return () => observer.disconnect()
  }, [visible])
  useEffect(() => {
    if (!visible) return
    let active = true
    const params = new URLSearchParams({ slug, item: item.id })
    void readPreview<Preview>(`/api/article-preview?${params}`).then(next => { if (active) setPreview(next) }).catch(() => {}).finally(() => { if (active) setEnded(true) })
    return () => { active = false }
  }, [visible, slug, item.id])
  const cover = !failed && preview?.imageUrl
  useEffect(() => {
    if (!cover || loaded) return
    const timeout = setTimeout(() => setFailed(true), 12_000)
    return () => clearTimeout(timeout)
  }, [cover, loaded])
  const publication = preview?.publication || new URL(item.url).hostname.replace(/^www\./, '')
  const excerpt = item.description || preview?.description
  const showFallback = !loaded && ((ended && !cover) || failed)
  return <div ref={root} className={`article-preview article-preview-${variant}${cover ? ' has-cover' : ''}`}>
    {cover && <img className={`article-cover${loaded ? ' is-loaded' : ''}`} src={cover} alt="" loading={variant === 'card' ? 'lazy' : 'eager'}
      ref={img => { if (img?.complete && img.naturalWidth) setLoaded(true) }} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />}
    {variant === 'card' ? <div className="article-copy">
      <p className="article-byline"><span>{publication}</span><time dateTime={item.date}>{shortDate(item.date)}</time></p>
      <h3><a href={item.url} target="_blank" rel="noreferrer">{item.title}<span className="visually-hidden"> (opens Substack)</span></a></h3>
      {excerpt && excerpt !== item.title && <p className="article-excerpt">{excerpt}</p>}
      {children}
    </div> : <div className={`article-art-fallback${showFallback ? '' : ' is-hidden'}`} aria-hidden="true"><small>Post</small><span>{item.title}</span></div>}
  </div>
}
