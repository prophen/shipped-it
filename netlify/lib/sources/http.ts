export class UpstreamError extends Error {
  status: number
  emptyRepository = false
  constructor(status: number) { super(`Upstream returned ${status}`); this.status = status }
}
// All callers construct URLs on fixed public hosts. Never follow an upstream redirect.
export async function fetchText(url: string, signal: AbortSignal, headers: Record<string, string> = {}): Promise<string> {
  const options: RequestInit = { signal, redirect: 'error', headers: { 'User-Agent': 'ShippedIt/2026', ...headers } }
  let response = await fetch(url, options)
  // One retry for transient server failures, within the original source deadline.
  if ([502, 503, 504].includes(response.status) && !signal.aborted) {
    await response.body?.cancel()
    response = await fetch(url, options)
  }
  if (!response.body) throw new Error('Empty upstream response')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 2_000_000) throw new Error('Upstream response exceeds size limit')
      chunks.push(value)
    }
  } finally { await reader.cancel().catch(() => {}) }
  const text = Buffer.concat(chunks).toString('utf8')
  if (!response.ok) {
    const error = new UpstreamError(response.status)
    if (response.status === 409 && text.length < 1000) {
      try { error.emptyRepository = JSON.parse(text).message === 'Git Repository is empty.' } catch { /* Not the documented empty repo response. */ }
    }
    throw error
  }
  return text
}
export async function fetchJson(url: string, signal: AbortSignal, headers?: Record<string, string>): Promise<unknown> {
  return JSON.parse(await fetchText(url, signal, headers))
}
