'use client'

import { useEffect, useState } from 'react'
import type { Offer, SearchStreamEvent, SourceResult } from './types'

/** Fetches `/api/search` and invokes `onEvent` for every NDJSON line; shared by single- and multi-query search hooks. */
export async function streamSearchEvents(
  query: string,
  signal: AbortSignal,
  onEvent: (event: SearchStreamEvent) => void,
  refresh = false,
) {
  const params = new URLSearchParams({ q: query })
  if (refresh) params.set('refresh', '1')
  const res = await fetch(`/api/search?${params}`, { signal })
  if (!res.ok || !res.body) throw new Error(`Search failed (${res.status})`)
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += value
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (!line.trim()) continue
      onEvent(JSON.parse(line) as SearchStreamEvent)
    }
  }
}

export type SourceState = {
  id: string
  name: string
  status: 'pending' | 'ok' | 'error'
  count: number
  cached: boolean
  error?: string
  warning?: string
  fetchedAt?: string
  durationMs?: number
}

export type SearchState = {
  query: string
  sources: SourceState[]
  offers: Offer[]
  done: boolean
  error: string | null
}

const EMPTY: SearchState = { query: '', sources: [], offers: [], done: true, error: null }

function applyResult(state: SearchState, r: SourceResult): SearchState {
  return {
    ...state,
    offers: [...state.offers, ...r.offers],
    sources: state.sources.map((s) =>
      s.id === r.sourceId
        ? { ...s, status: r.status, count: r.offers.length, cached: r.cached, error: r.error, warning: r.warning, fetchedAt: r.fetchedAt, durationMs: r.durationMs }
        : s,
    ),
  }
}

/** Streams NDJSON results from /api/search; `nonce` > 0 forces a cache bypass. */
export function useSearchStream(query: string, nonce: number): SearchState {
  const [state, setState] = useState<SearchState>(EMPTY)

  useEffect(() => {
    if (query.trim().length < 2) {
      setState(EMPTY)
      return
    }
    const controller = new AbortController()
    setState({ ...EMPTY, query, done: false })

    ;(async () => {
      try {
        await streamSearchEvents(
          query,
          controller.signal,
          (event) => {
            setState((prev) => {
              if (event.type === 'start') {
                return { ...prev, sources: event.sources.map((s) => ({ ...s, status: 'pending', count: 0, cached: false })) }
              }
              if (event.type === 'source') return applyResult(prev, event)
              return { ...prev, done: true }
            })
          },
          nonce > 0,
        )
        setState((prev) => ({ ...prev, done: true }))
      } catch (err) {
        if (controller.signal.aborted) return
        setState((prev) => ({ ...prev, done: true, error: err instanceof Error ? err.message : 'Search failed' }))
      }
    })()

    return () => controller.abort()
  }, [query, nonce])

  // Before the effect kicks in, the state still belongs to the previous query.
  if (query.trim().length >= 2 && state.query !== query) return { ...EMPTY, query, done: false }
  return state
}
