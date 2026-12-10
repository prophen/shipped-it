import { readPreview } from '../lib/artwork'
import { useEffect, useRef, useState } from 'react'
import './RepoSitePreview.css'
interface Result { sites: { url: string; source: string }[]; siteUrl: string | null; imageUrl: string | null; kind: 'social' | 'screenshot' | 'none'; pending?: boolean }
// onArt reports when the art overlay has a loaded image ('ready') or none is coming ('none'), so playback can hide its title tile meanwhile.
export default function RepoSitePreview({ slug, item, variant, onArt }: { slug: string; item: { id: string; title: string }; variant: 'card' | 'art'; onArt?: (state: 'ready' | 'none') => void }) {
  const marker = useRef<HTMLSpanElement>(null)
  const [visible, setVisible] = useState(variant === 'art')
  const [result, setResult] = useState<Result | null>(null)
  const [site, setSite] = useState('')
  const [mode, setMode] = useState('auto')
  const [hidden, setHidden] = useState(false)
  const [failed, setFailed] = useState(false)
  const [ended, setEnded] = useState(false)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (visible || !marker.current) return
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect() } }, { rootMargin: '120px' })
    observer.observe(marker.current); return () => observer.disconnect()
  }, [visible])
  useEffect(() => {
    if (!visible || hidden) return
    let active = true
    const params = new URLSearchParams({ slug, item: item.id, mode, ...(site ? { site } : {}) })
    void readPreview<Result>(`/api/site-preview?${params}`).then(next => { if (active) setResult(next) }).catch(() => { if (active) setEnded(true) })
    return () => { active = false }
  }, [visible, hidden, slug, item.id, site, mode])
  useEffect(() => {
    if (!result?.imageUrl || loaded) return
    const timeout = setTimeout(() => setFailed(true), 12_000)
    return () => clearTimeout(timeout)
  }, [result?.imageUrl, loaded])
  const none = hidden || failed || result?.kind === 'none' || (result !== null && (!result.imageUrl || !result.siteUrl)) || (ended && !result)
  const status = none ? 'none' : loaded ? 'ready' : undefined
  useEffect(() => { if (status) onArt?.(status) }, [status, onArt])
  if (hidden || failed || result?.kind === 'none') return null
  if (!result?.imageUrl || !result.siteUrl) return variant === 'card' ? <span ref={marker} className="repo-site-preview repo-site-preview-sentinel" aria-hidden="true" /> : null
  const host = new URL(result.siteUrl).hostname
  function refetch() { setResult(null); setEnded(false); setLoaded(false) }
  function chooseSite(value: string) { refetch(); setSite(value) }
  return <div className={`repo-site-preview repo-site-preview-${variant}${loaded ? ' is-loaded' : ''}`}>
    <a className="repo-site-preview-image" href={result.siteUrl} target="_blank" rel="noreferrer"><img src={result.imageUrl} alt="" loading={variant === 'art' ? 'eager' : 'lazy'}
      ref={img => { if (img?.complete && img.naturalWidth) setLoaded(true) }} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} /><span className="repo-site-preview-sr">Visit {item.title} website</span></a>
    <div className="repo-site-preview-caption"><a href={result.siteUrl} target="_blank" rel="noreferrer">{result.kind === 'social' ? 'Social preview from' : 'Screenshot of'} {host} ↗</a>
      {variant === 'card' && <details><summary>Preview options</summary><div className="repo-site-preview-options">
        {result.sites.length > 1 && <label>Website<select value={site || result.sites[0].url} onChange={event => chooseSite(event.target.value)}>{result.sites.map(candidate => <option key={candidate.url} value={candidate.url}>{candidate.url}</option>)}</select></label>}
        {mode !== 'screenshot' && <button type="button" onClick={() => { refetch(); setMode('screenshot') }}>Use screenshot instead</button>}
        <button type="button" onClick={() => setHidden(true)}>Hide preview</button><small>Changes apply to this visit.</small>
      </div></details>}
    </div>
  </div>
}
