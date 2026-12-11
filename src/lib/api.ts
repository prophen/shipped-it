import type { GenerateResult, Rewind } from './types'
async function requestJson<T>(url: string, init: RequestInit, timeout: number): Promise<T> {
  let response: Response
  try { response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout) }) }
  catch (e) {
    if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) throw new Error('This request took too long. Storage may be waking up. The operation may still finish; please wait before trying again.')
    throw new Error('Could not connect. Check your connection and try again.')
  }
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error ?? (response.status === 429 ? 'Too many requests. Please wait before trying again.' : 'The service is temporarily unavailable. Please try again shortly.'))
  if (!result) throw new Error('The service returned an incomplete response. Please try again shortly.')
  return result as T
}
export function generate(input: Record<string, unknown>): Promise<GenerateResult> {
  return requestJson('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }, 70_000)
}
export function getRewind(slug: string): Promise<Rewind> {
  return requestJson(`/api/rewind/${encodeURIComponent(slug)}`, {}, 20_000)
}
export function deleteRewind(token: string): Promise<{ deleted: true }> {
  return requestJson('/api/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }, 20_000)
}

export function renameRewind(slug: string, token: string, displayName: string): Promise<{ displayName: string }> {
  return requestJson('/api/rename', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, token, displayName }) }, 20_000)
}
