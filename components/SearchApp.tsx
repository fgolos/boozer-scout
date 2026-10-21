'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import BestPicks from '@/components/BestPicks'
import EmptyState from '@/components/EmptyState'
import ErrorAlert from '@/components/ErrorAlert'
import FilterBar from '@/components/FilterBar'
import OfferCard from '@/components/OfferCard'
import RecentSearches from '@/components/RecentSearches'
import SearchBox from '@/components/SearchBox'
import SourceStatusBar from '@/components/SourceStatusBar'
import { recordBest, recordSearch, removeEntry, togglePin } from '@/lib/history'
import { parseQuery } from '@/lib/match'
import { DEFAULT_RANK_OPTIONS, rankOffers, type RankOptions } from '@/lib/scoring'
import { useHistory } from '@/lib/useHistory'
import { usePrefs } from '@/lib/usePrefs'
import { useSearchStream } from '@/lib/useSearchStream'

const EXAMPLES = ['Campari', 'Aperol', 'Koskenkorva 1L', 'Lillet Blanc', 'Fever-Tree tonic', 'Hendrick’s']
const PAGE = 15

export default function SearchApp() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const query = params.get('q')?.trim() ?? ''

  const [history, updateHistory] = useHistory()
  const [nonce, setNonce] = useState(0)
  const [viewOptions, setViewOptions] = useState<RankOptions>(DEFAULT_RANK_OPTIONS)
  const [prefs, updatePrefs] = usePrefs()
  const options = useMemo<RankOptions>(() => ({ ...viewOptions, ...prefs }), [viewOptions, prefs])
  const setOptions = (next: RankOptions | ((o: RankOptions) => RankOptions)) => {
    const value = typeof next === 'function' ? next(options) : next
    setViewOptions(value)
    if (value.city !== prefs.city || value.allowPickup !== prefs.allowPickup) {
      updatePrefs({ city: value.city, allowPickup: value.allowPickup })
    }
  }
  const [showAll, setShowAll] = useState(false)
  const state = useSearchStream(query, nonce)

  const ranked = useMemo(
    () => rankOffers(state.offers, parseQuery(query || ' '), options),
    [state.offers, query, options],
  )

  const runSearch = (q: string) => {
    setOptions((o) => ({ ...o, sizeL: null }))
    setShowAll(false)
    setNonce(0)
    router.push(`${pathname}?q=${encodeURIComponent(q)}`)
  }

  // Record on query change so URL-driven searches (links, bookmarks, back/forward) land in history too.
  useEffect(() => {
    if (query.length >= 2) updateHistory((list) => recordSearch(list, query))
  }, [query, updateHistory])

  const best = ranked.bestValue
  useEffect(() => {
    if (!state.done || !query || state.error) return
    updateHistory((list) =>
      recordBest(
        list,
        query,
        best ? { storeName: best.storeName, perL: best.effectivePerL, price: best.price, volumeL: best.volumeL } : undefined,
      ),
    )
  }, [state.done, state.error, query, best, updateHistory])

  const perLOf = (o: (typeof ranked.exact)[number]) => (options.includeShipping ? o.effectivePerL : o.shelfPerL)
  const runnerUp = best ? ranked.exact.find((o) => o.inStock && o.storeId !== best.storeId && perLOf(o) != null) : undefined
  const barMax = Math.max(0, ...[...ranked.exact, ...ranked.related].map((o) => perLOf(o) ?? 0)) || null
  const visible = showAll ? ranked.exact : ranked.exact.slice(0, PAGE)
  const oldest = state.sources.reduce<string | null>(
    (acc, s) => (s.cached && s.fetchedAt && (!acc || s.fetchedAt < acc) ? s.fetchedAt : acc),
    null,
  )
  const loading = !state.done

  return (
    <main className="max-w-2xl mx-auto px-4 pt-5 pb-16 space-y-5">
      {!query && (
        <div className="text-center pt-6 pb-2">
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
            Where is it <span className="text-indigo-600">cheapest</span>?
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Searches Lithuanian shops & chains and ranks them by price per litre, delivery included.
          </p>
        </div>
      )}

      <SearchBox key={query} initialValue={query} history={history} busy={loading} onSearch={runSearch} />

      {!query && (
        <>
          <div className="flex flex-wrap justify-center gap-2">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => runSearch(ex)}
                className="px-3 py-1 rounded-full bg-white border border-gray-200 text-sm text-gray-600 hover:border-indigo-300 hover:text-indigo-600 transition"
              >
                {ex}
              </button>
            ))}
          </div>
          <RecentSearches
            history={history}
            onSelect={runSearch}
            onTogglePin={(q) => updateHistory((l) => togglePin(l, q))}
            onRemove={(q) => updateHistory((l) => removeEntry(l, q))}
          />
        </>
      )}

      {query && (
        <>
          <SourceStatusBar sources={state.sources} />
          {state.error && <ErrorAlert message={state.error} />}

          {ranked.exact.length === 0 && loading && (
            <div className="space-y-3" aria-label="Loading">
              <div className="skeleton h-40 rounded-2xl" />
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-20 rounded-xl" />
              ))}
            </div>
          )}

          {(ranked.exact.length > 0 || ranked.related.length > 0 || state.offers.length > 0) && (
            <FilterBar options={options} sizes={ranked.sizes} onChange={setOptions} />
          )}

          <BestPicks
            bestValue={best}
            lowestTotal={ranked.lowestTotal}
            runnerUpPerL={runnerUp ? perLOf(runnerUp) : null}
            options={options}
          />

          {ranked.exact.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                {ranked.exact.length} offers · ranked by {options.sort === 'perL' ? '€ per litre' : 'price'}
                {options.includeShipping ? ' incl. delivery' : ''}
              </h2>
              {visible.map((o, i) => (
                <OfferCard key={o.key} offer={o} rank={i + 1} options={options} range={ranked.perLRange} barMax={barMax} />
              ))}
              {!showAll && ranked.exact.length > PAGE && (
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="w-full py-2 text-sm text-indigo-600 hover:underline"
                >
                  Show all {ranked.exact.length}
                </button>
              )}
            </section>
          )}

          {state.done && ranked.exact.length === 0 && (
            <EmptyState
              icon="🤷"
              title="No exact matches"
              description={
                ranked.related.length > 0
                  ? 'Nothing matched every word — check the related products below or try a shorter name.'
                  : 'Try a shorter or differently spelled product name.'
              }
            />
          )}

          {ranked.related.length > 0 && (
            <details className="group" open={ranked.exact.length === 0}>
              <summary className="cursor-pointer list-none text-xs font-semibold uppercase tracking-wide text-gray-400 hover:text-gray-600">
                <span className="inline-block transition group-open:rotate-90">▸</span> {ranked.related.length} related
                products (variants, other sizes, partial matches)
              </summary>
              <div className="mt-2 space-y-2">
                {ranked.related.map((o) => (
                  <OfferCard key={o.key} offer={o} options={options} range={ranked.perLRange} barMax={barMax} muted />
                ))}
              </div>
            </details>
          )}

          {state.done && state.sources.length > 0 && (
            <footer className="flex items-center justify-between text-xs text-gray-400 pt-2 border-t border-gray-200">
              <span>
                {oldest ? `Some prices cached ${timeAgo(oldest)}` : 'Fresh prices'} · delivery fees are estimates for
                Vilnius
              </span>
              <button type="button" onClick={() => setNonce((n) => n + 1)} className="text-indigo-600 hover:underline">
                ↻ Refresh prices
              </button>
            </footer>
          )}
        </>
      )}
    </main>
  )
}

function timeAgo(iso: string): string {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000)
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  return `${Math.round(min / 60)} h ago`
}
