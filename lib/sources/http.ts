import https from 'node:https'
import { SocksProxyAgent } from 'socks-proxy-agent'
import type { Offer } from '../types'

export type SearchPayload = { offers: Offer[]; warning?: string }

export type SourceAdapter = {
  id: string
  name: string
  timeoutMs?: number
  /** Bump when cached offer semantics change, without invalidating unrelated sources. */
  cacheVersion?: number
  /** Revalidate offers whose observation can expire before the source cache entry does. */
  isOfferFresh?: (offer: Offer, now: Date) => boolean
  search: (query: string, signal: AbortSignal) => Promise<Offer[] | SearchPayload>
}

export function toOffers(result: Offer[] | SearchPayload): Offer[] {
  return Array.isArray(result) ? result : result.offers
}

export function warningOf(result: Offer[] | SearchPayload): string | undefined {
  return Array.isArray(result) ? undefined : result.warning
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'

// A few stores sit behind Cloudflare rules that block cloud/datacenter IPs (e.g. Vercel's) but allow
// residential ones. Routing just those requests through a residential SOCKS5 proxy (e.g. NordVPN's,
// see NORD_SOCKS_* below) works around it. If the proxy itself can't connect (e.g. a network that
// blocks the SOCKS5 protocol), fetchText retries directly. Unset -> always a direct fetch, as before.
let proxyAgent: SocksProxyAgent | null | undefined
function getProxyAgent(): SocksProxyAgent | null {
  if (proxyAgent !== undefined) return proxyAgent
  const user = process.env.NORD_SOCKS_USER
  const pass = process.env.NORD_SOCKS_PASS
  const host = process.env.NORD_SOCKS_HOST ?? 'se.socks.nordhold.net:1080'
  proxyAgent = user && pass ? new SocksProxyAgent(`socks5h://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}`) : null
  return proxyAgent
}

/** Node's `https` + a SOCKS5 agent; `fetch` (undici) doesn't support SOCKS dispatchers directly. */
function fetchViaProxyAgent(url: string, signal: AbortSignal, agent: SocksProxyAgent, accept: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      { agent, headers: { 'user-agent': UA, accept, 'accept-language': 'lt,en;q=0.8', 'accept-encoding': 'identity' } },
      (res) => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume()
          fetchViaProxyAgent(new URL(res.headers.location, url).toString(), signal, agent, accept).then(resolve, reject)
          return
        }
        if (!res.statusCode || res.statusCode >= 400) {
          res.resume()
          reject(new Error(`HTTP ${res.statusCode}`))
          return
        }
        const chunks: Buffer[] = []
        res.on('data', (c: Buffer) => chunks.push(c))
        res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
        res.on('error', reject)
      },
    )
    req.on('error', reject)
    signal.addEventListener('abort', () => req.destroy(new Error('Timed out')), { once: true })
    req.end()
  })
}

async function directFetch(url: string, signal: AbortSignal, accept: string): Promise<string> {
  const res = await fetch(url, {
    signal,
    headers: { 'user-agent': UA, accept, 'accept-language': 'lt,en;q=0.8' },
    redirect: 'follow',
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

export type FetchOpts = { viaProxy?: boolean; onFallback?: (proxyErr: Error) => void }

export async function fetchText(
  url: string,
  signal: AbortSignal,
  accept = 'text/html,application/json',
  opts: FetchOpts = {},
): Promise<string> {
  const agent = opts.viaProxy ? getProxyAgent() : null
  if (!agent) return directFetch(url, signal, accept)
  try {
    return await fetchViaProxyAgent(url, signal, agent, accept)
  } catch (proxyErr) {
    // Some networks (e.g. corporate firewalls) block the proxy protocol itself while still
    // allowing plain HTTPS browsing, so a direct fetch may succeed even when the proxy can't connect.
    try {
      const text = await directFetch(url, signal, accept)
      const err = proxyErr instanceof Error ? proxyErr : new Error(String(proxyErr))
      // A broken proxy (e.g. expired NordVPN credentials) is otherwise invisible once the
      // fallback saves the request, so log it and let the caller surface a UI warning too.
      console.warn(`[proxy] ${url} failed via proxy (${err.message}); used a direct fetch instead`)
      opts.onFallback?.(err)
      return text
    } catch {
      throw proxyErr
    }
  }
}

export async function fetchJson<T>(url: string, signal: AbortSignal, opts?: FetchOpts): Promise<T> {
  return JSON.parse(await fetchText(url, signal, 'application/json', opts)) as T
}

const TRACKING_PARAMS = /^(search|q|utm_.*|_.*)$/

export function absoluteUrl(href: string | undefined | null, base: string): string | null {
  if (!href) return null
  try {
    const u = new URL(href, base)
    for (const key of [...u.searchParams.keys()]) if (TRACKING_PARAMS.test(key)) u.searchParams.delete(key)
    return u.toString()
  } catch {
    return null
  }
}
