import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { generate } from '../lib/api'
import RecordingTape from '../components/RecordingTape'
import { parseArchiveFile } from '../lib/importFile'
import type { ArchiveImport, GenerateResult, Source } from '../lib/types'
/** What the visitor typed, shortened to something you would write on a label. The saved name comes from the server. */
function labelName(input: Record<string, string>) {
  const typed = input.displayName ?? input.github ?? input.substack ?? input.youtube ?? ''
  return typed.trim().replace(/^https?:\/\//, '').replace(/^(www\.)?(github|youtube)\.com\//, '').replace(/^@|\/+$/g, '') || 'Your public year'
}
export default function Home({ onGenerated }: { onGenerated: (result: GenerateResult) => void }) {
  const [imports, setImports] = useState<Partial<Record<Source, ArchiveImport>>>({})
  const [publicOnly, setPublicOnly] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [tapeName, setTapeName] = useState('')
  useEffect(() => {
    if (!busy) return
    const started = Date.now(); const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [busy])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError(''); setElapsed(0)
    const input = Object.fromEntries([...new FormData(event.currentTarget).entries()].filter(([, value]) => value !== '')) as Record<string, string>
    setTapeName(labelName(input))
    try {
      const archives = Object.values(imports)
      if (archives.length && !publicOnly) throw new Error('Confirm that imported metadata describes only public items you have permission to share.')
      const payload = { ...input, ...(archives.length ? { imports: archives } : {}) }
      if (new TextEncoder().encode(JSON.stringify(payload)).length > 2_000_000) throw new Error('Keep the combined public metadata archives below 2 MB.')
      const result = await generate(payload)
      onGenerated(result)
    } catch (e) { setError(e instanceof Error ? e.message : 'Please try again.') }
    finally { setBusy(false) }
  }
  async function loadArchive(source: Source, file?: File) {
    setError(''); setPublicOnly(false)
    setImports(current => { const next = { ...current }; delete next[source]; return next })
    if (!file) return
    try {
      if (file.size > 2_000_000) throw new Error('Keep each metadata file below 2 MB.')
      const archive = parseArchiveFile(await file.text(), file.name, source)
      setImports(current => ({ ...current, [source]: archive }))
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not read archive.') }
  }
  return <main className="home-layout">
    <section className="home-intro">
      <p className="eyebrow">A public year, collected.</p>
      <h1>You put it<br />out there.<br /><em>Keep the proof.</em></h1>
      <p className="home-lede">Add your public GitHub, Substack or YouTube. We count what you put out in 2026, then you pick up to nine pieces for a tape you can share.</p>
      <a className="button secondary" href="/r/sample-2026">Play a sample 2026 <span aria-hidden="true">↗</span></a>
      <p className="fine">Nikema’s real public work. Clearly labeled as a sample.</p>
    </section>
    <section className="form-panel" aria-label="Create your rewind">
      <p className="eyebrow">Start with your public links</p>
      <h2>What did you put into the world?</h2>
      <p className="fine">One source is enough. No account needed.</p>
    <form onSubmit={submit}>
      <label>GitHub username or profile<input name="github" placeholder="prophen" maxLength={200} /></label>
      <label>Substack publication URL<input name="substack" placeholder="https://nikema.substack.com" maxLength={200} /></label>
      <label>YouTube channel URL or @handle<input name="youtube" placeholder="@nikemaprophet" maxLength={200} /></label>
      <label>Display name (optional)<input name="displayName" maxLength={80} /></label>
      <details>
        <summary>Add a public metadata archive (CSV or JSON)</summary>
        <p>Use this when a public API cannot supply your history. Start with the <a href="/archive-template.csv" download>CSV template</a> or <a href="/archive-template.json" download>JSON template</a>; replace the examples with your public title, ISO date, and URL records. Export your source data, then keep only these three fields and public items. Raw platform exports are not accepted.</p>
        <p>An archive replaces that source’s automatic fetch. All unique in-period records count; only highlights are shortened. Imported completeness is user-supplied, not independently verified. Keep the matching profile above.</p>
        {(['github', 'substack', 'youtube'] as const).map(source => <label key={source}>{source} public metadata
          <input type="file" accept=".csv,.json,text/csv,application/json" onChange={e => { void loadArchive(source, e.target.files?.[0]) }} />
          {imports[source] && <span>{imports[source]?.items.length} records loaded</span>}
        </label>)}
        {Object.keys(imports).length > 0 && <label className="consent"><input type="checkbox" checked={publicOnly} onChange={e => setPublicOnly(e.target.checked)} /> These records describe public items I have permission to share. The recap and highlights will be public.</label>}
      </details>
      <p className="fine">Add at least one source. Collection pages through available history and can take up to 45 seconds. Any API limit or missing page is marked partial. This year is still in progress: coverage ends at collection time.</p>
      <button disabled={busy}>{busy ? 'Building your rewind…' : 'Make my 2026 rewind ↗'}</button>
    </form>

      <p className="fine">We read public metadata and store your recap so its link keeps working. <a href="/privacy">How your data is used</a>.</p>
      {busy && <RecordingTape name={tapeName} year={2026} elapsed={elapsed} />}
      {error && <div className="error-note" role="alert"><p>{error}</p><a href="/r/sample-2026">Play the sample while you wait ↗</a></div>}
    </section>
  </main>
}
