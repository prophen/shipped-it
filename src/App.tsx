import { useEffect, useState } from 'react'
import type { GenerateResult } from './lib/types'
import Home from './routes/Home'
import Rewind from './routes/Rewind'
import Privacy from './routes/Privacy'
import Delete from './routes/Delete'
import './App.css'
export default function App() {
  const [path, setPath] = useState(window.location.pathname)
  const [created, setCreated] = useState<GenerateResult>()
  useEffect(() => { const change = () => { setPath(window.location.pathname); setCreated(undefined) }; window.addEventListener('popstate', change); return () => window.removeEventListener('popstate', change) }, [])
  function open(result: GenerateResult) {
    setCreated(result); history.pushState(null, '', `/r/${result.slug}`); setPath(`/r/${result.slug}`); window.scrollTo(0, 0)
  }
  return <><a className="skip-link" href="#content">Skip to content</a><header className="site-header"><a className="brand" href="/"><span className="brand-mark" aria-hidden="true">↗</span> Shipped It<span className="brand-year">2026</span></a><a className="header-link" href="/r/sample-2026">Play the sample ↗</a></header>
    <div id="content" tabIndex={-1}>{path === '/' ? <Home onGenerated={open} /> : path === '/privacy' ? <Privacy /> : path === '/delete' ? <Delete /> : path.startsWith('/r/') ? <Rewind key={path} slug={path.slice(3)} initial={created} /> : <main className="message-page"><h1>Nothing shipped here.</h1><a href="/">Start your rewind</a></main>}</div>
    <footer className="site-footer"><span>Built only from public metadata.</span><a href="/privacy">Privacy</a></footer></>
}
