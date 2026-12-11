import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { renameRewind } from '../lib/api'

export default function EditName({ name, slug, initialToken, onSaved }: { name: string; slug: string; initialToken?: string; onSaved: (name: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  const [token, setToken] = useState(initialToken ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  function close() { setEditing(false); setError(''); requestAnimationFrame(() => trigger.current?.focus()) }
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('')
    try {
      const result = await renameRewind(slug, token.trim(), draft.trim())
      onSaved(result.displayName); close()
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save your name. Try again.') }
    finally { setBusy(false) }
  }
  return <section aria-label="Edit display name" className="name-editor">
    <div className="actions"><span>{name}</span><button ref={trigger} className="small secondary" aria-expanded={editing} onClick={() => { setDraft(name); setError(''); setEditing(true) }} hidden={editing}>Edit name</button></div>
    {editing && <form onSubmit={save}>
      <label>Display name<input autoFocus value={draft} onChange={e => setDraft(e.target.value)} maxLength={80} required disabled={busy} /></label>
      {!initialToken && <><p className="fine">Enter the delete token you saved when you created this rewind to update its name.</p><label>Delete token<input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} required disabled={busy} /></label></>}
      <div className="actions"><button className="small" disabled={busy || !draft.trim()}>{busy ? 'Saving…' : 'Save name'}</button><button type="button" className="small secondary" disabled={busy} onClick={close}>Cancel</button></div>
      {error && <p role="alert">{error}</p>}
    </form>}
  </section>
}
