'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import EmptyState from '@/components/EmptyState'
import ErrorAlert from '@/components/ErrorAlert'
import OfferCard from '@/components/OfferCard'
import RecentSearches from '@/components/RecentSearches'
import ResultsToolbar from '@/components/ResultsToolbar'
import SearchBox from '@/components/SearchBox'
import SourceStatusBar from '@/components/SourceStatusBar'
import { recordBest, recordSearch, removeEntry, togglePin } from '@/lib/history'
import { dismiss, dismissedId, restore } from '@/lib/dismissed'
import { hideKeyword, keywordId, matchesHiddenKeyword, unhideKeyword } from '@/lib/hiddenKeywords'
import { parseQuery } from '@/lib/match'
import { normalizeText } from '@/lib/normalize'
import { DEFAULT_RANK_OPTIONS, rankOffers, type RankOptions } from '@/lib/scoring'
import { useDismissed } from '@/lib/useDismissed'
import { useHiddenKeywords } from '@/lib/useHiddenKeywords'
import { useHistory } from '@/lib/useHistory'
import { usePrefs } from '@/lib/usePrefs'
import { useSearchStream } from '@/lib/useSearchStream'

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
    if (value.city !== prefs.city) {
      updatePrefs({ city: value.city })
    }
  }
  const [showAll, setShowAll] = useState(false)
  const state = useSearchStream(query, nonce)
  const [dismissed, updateDismissed] = useDismissed()
  const [keywords, updateKeywords] = useHiddenKeywords()
  const [undo, setUndo] = useState<{ kind: 'item' | 'keyword'; id: string; label: string } | null>(null)

  const dismissedIds = useMemo(() => new Set(dismissed.map((d) => d.id)), [dismissed])
  const visibleOffers = useMemo(
    () =>
      state.offers.filter(
        (o) => !dismissedIds.has(dismissedId(query, o.storeId, o.title)) && !matchesHiddenKeyword(keywords, query, o.title),
      ),
    [state.offers, dismissedIds, keywords, query],
  )
  // "Manage hidden" only ever lists (and un-hides) items/keywords from this exact search, since both
  // are scoped per-query — hiding a flavour while searching "Koskenkorva" shouldn't surface
  // in, say, a later "Strawberry" search.
  const dismissedHere = useMemo(
    () => dismissed.filter((d) => normalizeText(d.query) === normalizeText(query)),
    [dismissed, query],
  )
  const keywordsHere = useMemo(
    () => keywords.filter((k) => normalizeText(k.query) === normalizeText(query)),
    [keywords, query],
  )

  const ranked = useMemo(
    () => rankOffers(visibleOffers, parseQuery(query || ' '), options),
    [visibleOffers, query, options],
  )

  const keywordCounts = useMemo(() => {
    const candidates = rankOffers(
      state.offers.filter((o) => !dismissedIds.has(dismissedId(query, o.storeId, o.title))),
      parseQuery(query || ' '),
      options,
    )
    const counts = new Map(keywordsHere.map((k) => [k.id, 0]))
    let total = 0
    for (const offer of [...candidates.exact, ...candidates.related]) {
      let hidden = false
      for (const keyword of keywordsHere) {
        if (matchesHiddenKeyword([keyword], query, offer.title)) {
          counts.set(keyword.id, (counts.get(keyword.id) ?? 0) + 1)
          hidden = true
        }
      }
      if (hidden) total++
    }
    return { counts, total }
  }, [state.offers, dismissedIds, query, options, keywordsHere])

  const handleDismiss = (o: { storeId: string; storeName: string; title: string }) => {
    updateDismissed((list) => dismiss(list, query, o.storeId, o.storeName, o.title))
    const id = dismissedId(query, o.storeId, o.title)
    setUndo({ kind: 'item', id, label: `“${o.title}” from ${o.storeName}` })
    window.setTimeout(() => setUndo((cur) => (cur?.id === id ? null : cur)), 5000)
  }

  const handleHideWord = (word: string) => {
    updateKeywords((list) => hideKeyword(list, query, word))
    const id = keywordId(query, word)
    setUndo({ kind: 'keyword', id, label: `all “${word}” results` })
    window.setTimeout(() => setUndo((cur) => (cur?.id === id ? null : cur)), 5000)
  }

  const runSearch = (q: string) => {
    setOptions((o) => ({ ...o, sizeFilter: [] }))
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
  const barMax = Math.max(0, ...[...ranked.exact, ...ranked.related].map((o) => perLOf(o) ?? 0)) || null
  const visible = showAll ? ranked.exact : ranked.exact.slice(0, PAGE)
  const oldest = state.sources.reduce<string | null>(
    (acc, s) => (s.cached && s.fetchedAt && (!acc || s.fetchedAt < acc) ? s.fetchedAt : acc),
    null,
  )
  const loading = !state.done

  return (
    <main className="max-w-2xl mx-auto px-2 pt-2 pb-2 space-y-2">
      {!query && (
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">
            Where is it <span className="text-indigo-600">cheapest</span>?
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Searches Lithuanian shops & chains and ranks them by price per litre, delivery included.
          </p>
        </div>
      )}

      <div className={query ? 'space-y-2' : undefined}>
        <SearchBox key={query} initialValue={query} history={history} busy={loading} onSearch={runSearch} />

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

            {ranked.exact.length > 0 && (
              <section className="space-y-2">
                <ResultsToolbar count={ranked.exact.length} sizes={ranked.sizes} options={options} onChange={setOptions} />
                {visible.map((o, i) => (
                  <OfferCard
                    key={o.key}
                    offer={o}
                    rank={i + 1}
                    options={options}
                    range={ranked.perLRange}
                    barMax={barMax}
                    onDismiss={handleDismiss}
                    onHideWord={handleHideWord}
                  />
                ))}
                {!showAll && ranked.exact.length > PAGE && (
                  <button
                    type="button"
                    onClick={() => setShowAll(true)}
                    className="w-full text-center text-sm text-indigo-600 hover:underline"
                  >
                    Show all {ranked.exact.length}
                  </button>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {!query && (
        <RecentSearches
          history={history}
          onSelect={runSearch}
          onTogglePin={(q) => updateHistory((l) => togglePin(l, q))}
          onRemove={(q) => updateHistory((l) => removeEntry(l, q))}
        />
      )}

      {query && (
        <>
          {state.done && ranked.exact.length === 0 && (
            <EmptyState
              icon="🤷"
              title="No exact matches"
              description={
                ranked.related.length > 0
                  ? 'Check the automatically set-aside products in Other & hidden results below, or try a different search.'
                  : dismissedHere.length > 0 || keywordsHere.length > 0
                    ? 'You have hidden items or keywords for this search. Review them in Other & hidden results below.'
                    : 'Try a shorter or differently spelled product name.'
              }
            />
          )}

          {(ranked.related.length > 0 || dismissedHere.length > 0 || keywordsHere.length > 0) && (
            <details className="group" open={ranked.exact.length === 0}>
              <summary className="cursor-pointer list-none text-xs font-semibold uppercase tracking-wide text-gray-400 hover:text-gray-600">
                <span className="inline-block transition group-open:rotate-90">▸</span> Other &amp; hidden results
                <span className="ml-1 font-normal normal-case tracking-normal">
                  ({ranked.related.length} automatic · {dismissedHere.length} hidden items · {keywordsHere.length} keyword rules hiding {keywordCounts.total} {keywordCounts.total === 1 ? 'item' : 'items'})
                </span>
              </summary>
              <div className="mt-2 space-y-4">
                {ranked.related.length > 0 && (
                  <section aria-label="Automatically set aside" className="space-y-2">
                    <h2 className="text-xs font-semibold text-gray-600">Automatically set aside</h2>
                    <p className="text-xs text-gray-500">
                      Possible variants, other sizes or partial matches. Each product shows the rule that set it aside.
                      These are not hidden by you.
                    </p>
                    {ranked.related.map((o) => (
                      <OfferCard
                        key={o.key}
                        offer={o}
                        options={options}
                        range={ranked.perLRange}
                        barMax={barMax}
                        muted
                        onDismiss={handleDismiss}
                        onHideWord={handleHideWord}
                      />
                    ))}
                  </section>
                )}
                {(dismissedHere.length > 0 || keywordsHere.length > 0) && (
                  <section aria-label="Hidden by you" className="space-y-2 text-xs text-gray-500">
                    <h2 className="font-semibold text-gray-600">Hidden by you</h2>
                    <p>
                      Saved for this search only. A keyword rule can hide multiple products.
                      Counts reflect current results and filters, excluding individually hidden items.
                      An item matching multiple keywords counts once in the summary.
                      Restoring removes your exclusion; automatic matching rules still apply.
                    </p>
                    <ul className="space-y-1">
                      {keywordsHere.map((k) => (
                        <li key={k.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            Keyword · &ldquo;{k.keyword}&rdquo; · {keywordCounts.counts.get(k.id) ?? 0}{' '}
                            {keywordCounts.counts.get(k.id) === 1 ? 'item' : 'items'} hidden
                          </span>
                          <button
                            type="button"
                            onClick={() => updateKeywords((list) => unhideKeyword(list, k.id))}
                            className="shrink-0 text-indigo-600 hover:underline"
                          >
                            Restore
                          </button>
                        </li>
                      ))}
                      {dismissedHere.map((d) => (
                        <li key={d.id} className="flex items-center justify-between gap-2">
                          <span className="truncate">
                            {d.storeName} · {d.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateDismissed((list) => restore(list, d.id))}
                            className="shrink-0 text-indigo-600 hover:underline"
                          >
                            Restore
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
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

      {undo && (
        <div className="fixed inset-x-0 bottom-4 flex justify-center z-50 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full bg-gray-900 text-white text-xs px-4 py-2 shadow-lg">
            <span>Hid {undo.label}</span>
            <button
              type="button"
              onClick={() => {
                if (undo.kind === 'item') updateDismissed((list) => restore(list, undo.id))
                else updateKeywords((list) => unhideKeyword(list, undo.id))
                setUndo(null)
              }}
              className="font-semibold text-indigo-300 hover:text-indigo-200"
            >
              Undo
            </button>
          </div>
        </div>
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
