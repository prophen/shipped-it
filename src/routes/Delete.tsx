import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteRewind } from '../lib/api'
export default function Delete() {
  const [token, setToken] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [deleted, setDeleted] = useState(false)
  const [error, setError] = useState('')
  const [slow, setSlow] = useState(false)
  const result = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (deleted) result.current?.focus() }, [deleted])
  useEffect(() => { if (!busy) return; const timer = setTimeout(() => setSlow(true), 3000); return () => clearTimeout(timer) }, [busy])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!confirmed || busy) return
    setBusy(true); setSlow(false); setError('')
    try { await deleteRewind(token.trim()); setToken(''); setDeleted(true) }
    catch (e) { setError(e instanceof Error ? e.message : 'Please try again shortly.') }
    finally { setBusy(false) }
  }
  return <main className="prose-page"><p className="eyebrow">Your rewind. Your choice.</p>
    {deleted ? <><h1 ref={result} tabIndex={-1}>Your rewind is deleted.</h1><p>Its saved stories, source links, fact sheet and ownership hash have been removed, along with its source cache. The share URL no longer opens it.</p><p>Previously downloaded images, open tabs, and copies cached by other services may remain. Public source posts are unchanged.</p><a className="button" href="/">Back to Shipped It</a></> : <>
      <h1>Delete your rewind.</h1><p>Paste the private delete token shown when you created it. This permanently removes that saved rewind. Anyone holding the token can delete it, so don’t share it.</p>
      <form onSubmit={submit} aria-busy={busy}>
        <label>Delete token<input type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} required minLength={43} maxLength={43} value={token} onChange={e => setToken(e.target.value.trim())} disabled={busy} aria-describedby="token-help" /></label>
        <p id="token-help" className="fine">Tokens cannot be recovered. A public share link does not authorize deletion. The sample cannot be deleted.</p>
        <label className="consent"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} disabled={busy} />I understand this permanently deletes the rewind and cannot be undone.</label>
        <button disabled={busy || !confirmed}>{busy ? 'Deleting…' : 'Permanently delete rewind'}</button>
        {busy && <p role="status">{slow ? 'Still connecting. Storage may be waking up; please keep this page open.' : 'Checking your token and removing the rewind…'}</p>}
        {error && <p role="alert">{error}</p>}
      </form><p className="fine">Deletion does not remove the original public work or copies someone already saved. A future request can collect public sources again. <a href="/privacy">Privacy details</a></p>
    </>}
  </main>
}
