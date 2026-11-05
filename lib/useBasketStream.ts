'use client'

import { useEffect, useState } from 'react'
import { streamSearchEvents } from './useSearchStream'
import type { Offer } from './types'

export type BasketItemState = {
  query: string
  offers: Offer[]
  done: boolean
  error: string | null
}

const stateFor = (query: string): BasketItemState => ({ query, offers: [], done: false, error: null })

/** Runs one `/api/search` stream per basket item in parallel and keeps each item's offers separate. */
export function useBasketStream(queries: string[]): Record<string, BasketItemState> {
  const key = queries.join('\u0000')
  const [state, setState] = useState<Record<string, BasketItemState>>({})

  useEffect(() => {
    const controller = new AbortController()

    ;(async () => {
      setState(Object.fromEntries(queries.map((q) => [q, stateFor(q)])))
      await Promise.all(
        queries.map((query) =>
          streamSearchEvents(query, controller.signal, (event) => {
            if (event.type !== 'source') return
            setState((prev) => ({
              ...prev,
              [query]: { ...prev[query], offers: [...prev[query].offers, ...event.offers] },
            }))
          })
            .then(() => setState((prev) => ({ ...prev, [query]: { ...prev[query], done: true } })))
            .catch((err) => {
              if (controller.signal.aborted) return
              setState((prev) => ({
                ...prev,
                [query]: { ...prev[query], done: true, error: err instanceof Error ? err.message : 'Search failed' },
              }))
            }),
        ),
      )
    })()

    return () => controller.abort()
    // Re-run only when the basket's query list actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return state
}
