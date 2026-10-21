import type { Offer } from '../types'

export type SourceAdapter = {
  id: string
  name: string
  search: (query: string, signal: AbortSignal) => Promise<Offer[]>
}

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'

export async function fetchText(url: string, signal: AbortSignal, accept = 'text/html,application/json'): Promise<string> {
  const res = await fetch(url, {
    signal,
    headers: { 'user-agent': UA, accept, 'accept-language': 'lt,en;q=0.8' },
    redirect: 'follow',
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

export async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  return JSON.parse(await fetchText(url, signal, 'application/json')) as T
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
