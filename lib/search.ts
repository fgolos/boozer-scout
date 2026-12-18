import type { Cache } from './cache'
import type { SourceAdapter } from './sources'
import { toOffers, warningOf } from './sources/http'
import type { Offer, SourceResult } from './types'

export type SearchOptions = {
  cache: Cache
  ttlMs: number
  refresh?: boolean
  timeoutMs?: number
}

export const normalizeQueryKey = (q: string) => q.trim().toLowerCase().replace(/\s+/g, ' ')

export async function searchSource(
  source: SourceAdapter,
  query: string,
  { cache, ttlMs, refresh = false, timeoutMs = 10_000 }: SearchOptions,
): Promise<SourceResult> {
  const started = Date.now()
  const key = `v${source.cacheVersion ?? 1}:${source.id}:${normalizeQueryKey(query)}`
  const base = { sourceId: source.id, sourceName: source.name }

  if (!refresh) {
    const hit = await cache.get<Offer[]>(key, ttlMs)
    if (hit) {
      const { isOfferFresh } = source
      const offers = isOfferFresh ? hit.value.filter((offer) => isOfferFresh(offer, new Date())) : hit.value
      return { ...base, status: 'ok', offers, cached: true, fetchedAt: hit.storedAt, durationMs: Date.now() - started }
    }
  }

  try {
    const result = await source.search(query, AbortSignal.timeout(source.timeoutMs ?? timeoutMs))
    const offers = toOffers(result)
    const warning = warningOf(result)
    await cache.set(key, offers).catch(() => undefined)
    return { ...base, status: 'ok', offers, warning, cached: false, fetchedAt: new Date().toISOString(), durationMs: Date.now() - started }
  } catch (err) {
    const error =
      err instanceof Error ? (err.name === 'TimeoutError' ? 'Timed out' : err.message) : 'Unknown error'
    return { ...base, status: 'error', offers: [], error, cached: false, fetchedAt: new Date().toISOString(), durationMs: Date.now() - started }
  }
}

/** Runs all sources in parallel and yields each result as soon as it completes. */
export async function* searchAll(
  sources: SourceAdapter[],
  query: string,
  opts: SearchOptions,
): AsyncGenerator<SourceResult> {
  const pending = new Map<number, Promise<{ i: number; result: SourceResult }>>()
  sources.forEach((s, i) => pending.set(i, searchSource(s, query, opts).then((result) => ({ i, result }))))
  while (pending.size > 0) {
    const { i, result } = await Promise.race(pending.values())
    pending.delete(i)
    yield result
  }
}
