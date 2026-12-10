import { lookup } from 'node:dns/promises'
import { request } from 'node:https'
import { isIP } from 'node:net'
import type { LookupFunction } from 'node:net'
import ipaddr from 'ipaddr.js'

export function publicAddress(value: string): boolean {
  try { return ipaddr.process(value).range() === 'unicast' } catch { return false }
}
export function publicUrl(value: string, base?: string): URL {
  const url = new URL(value, base)
  const hostname = url.hostname.replace(/^\[|\]$/g, '')
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.href.length > 1500 || !hostname.includes('.') && !isIP(hostname)) throw new Error('Public HTTPS URL required')
  if (/(^|\.)(localhost|local|internal|lan|home|test|invalid|onion)$/.test(hostname) || hostname.endsWith('.') || isIP(hostname) && !publicAddress(hostname)) throw new Error('Nonpublic host')
  url.hash = ''
  return url
}
export interface PublicResponse { url: string; status: number; contentType: string; body: Buffer }
export async function safePublicFetch(value: string, signal: AbortSignal, maxBytes = 1_500_000): Promise<PublicResponse> {
  let url = publicUrl(value)
  for (let hop = 0; hop <= 3; hop++) {
    signal.throwIfAborted()
    const hostname = url.hostname.replace(/^\[|\]$/g, '')
    const addresses = isIP(hostname) ? [{ address: hostname, family: isIP(hostname) }] : await new Promise<{ address: string; family: number }[]>((resolve, reject) => {
      const abort = () => reject(new Error('DNS lookup timed out'))
      signal.addEventListener('abort', abort, { once: true })
      void lookup(hostname, { all: true }).then(resolve, reject).finally(() => signal.removeEventListener('abort', abort))
      if (signal.aborted) abort()
    })
    signal.throwIfAborted()
    if (!addresses.length || addresses.some(entry => !publicAddress(entry.address))) throw new Error('Nonpublic DNS answer')
    // Pin the validated address into the connection lookup; retain hostname for TLS/SNI.
    const pinned: LookupFunction = (_host, options, callback) => {
      const entry = addresses.find(address => address.family === 4) ?? addresses[0]
      if (options.all) callback(null, [{ address: entry.address, family: entry.family }])
      else callback(null, entry.address, entry.family)
    }
    const response = await new Promise<{ status: number; location?: string; type: string; body: Buffer }>((resolve, reject) => {
      const req = request(url, { method: 'GET', lookup: pinned, agent: false, signal, headers: { 'User-Agent': 'ShippedIt-Preview/1.0', Accept: 'text/html,image/png,image/jpeg,image/webp,application/json', 'Accept-Encoding': 'identity' } }, res => {
        const status = res.statusCode ?? 502
        if ([301, 302, 303, 307, 308].includes(status)) { res.destroy(); resolve({ status, location: res.headers.location, type: '', body: Buffer.alloc(0) }); return }
        if (res.headers['content-encoding'] && res.headers['content-encoding'] !== 'identity') { res.destroy(); reject(new Error('Encoded response unsupported')); return }
        const chunks: Buffer[] = []; let size = 0
        res.on('data', (chunk: Buffer) => { size += chunk.length; if (size > maxBytes) { res.destroy(new Error('Preview exceeds size limit')); return }; chunks.push(chunk) })
        res.on('error', reject)
        res.on('end', () => resolve({ status, type: res.headers['content-type'] ?? '', body: Buffer.concat(chunks) }))
      })
      req.on('error', reject); req.end()
    })
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      if (!response.location || hop === 3) throw new Error('Too many redirects')
      url = publicUrl(response.location, url.href)
      continue
    }
    return { url: url.href, status: response.status, contentType: response.type, body: response.body }
  }
  throw new Error('Redirect limit')
}
