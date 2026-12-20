'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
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
import { basketSizeConstraints, basketVolumes, setBasketItem, type BasketItemConstraints } from '@/lib/basketList'
import { formatVolume } from '@/lib/normalize'
import { normalizeText } from '@/lib/normalize'
import { combinePurchaseOptionCards, DEFAULT_RANK_OPTIONS, rankOffers, type RankOptions } from '@/lib/scoring'
import { useDismissed } from '@/lib/useDismissed'
import { useHiddenKeywords } from '@/lib/useHiddenKeywords'
import { useHistory } from '@/lib/useHistory'
import { useBasketList } from '@/lib/useBasketList'
import { usePrefs } from '@/lib/usePrefs'
import { useSearchStream } from '@/lib/useSearchStream'

const PAGE = 15

export default function SearchApp() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const query = params.get('q')?.trim() ?? ''

  const [history, updateHistory] = useHistory()
  const [, updateBasket] = useBasketList()
  const [basketNotice, setBasketNotice] = useState<{ query: string; message: string } | null>(null)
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
  const [undo, setUndo] = useState<{ kind: 'item' | 'keyword'; id: string; label: string; itemIds?: string[] } | null>(null)
  // Per-search store filter: sources switched off in the status bar. Resets on every new query.
  const [disabledSources, setDisabledSources] = useState<ReadonlySet<string>>(new Set())
  const [filterQuery, setFilterQuery] = useState(query)
  if (filterQuery !== query) {
    setFilterQuery(query)
    setDisabledSources(new Set())
  }

  const dismissedIds = useMemo(() => new Set(dismissed.map((d) => d.id)), [dismissed])
  const activeOffers = useMemo(
    () => (disabledSources.size === 0 ? state.offers : state.offers.filter((o) => !disabledSources.has(o.sourceId))),
    [state.offers, disabledSources],
  )
  const visibleOffers = useMemo(
    () =>
      activeOffers.filter(
        (o) => !dismissedIds.has(dismissedId(query, o.storeId, o.title)) && !matchesHiddenKeyword(keywords, query, o.title),
      ),
    [activeOffers, dismissedIds, keywords, query],
  )
  // Per-source match counts for the store filter chips — computed independent of disabledSources
  // so a toggled-off store still shows how many *matching* offers it would contribute if re-enabled,
  // rather than the store's own raw search-engine hit count (which is often far larger/noisier).
  const matchableOffers = useMemo(
    () =>
      state.offers.filter(
        (o) => !dismissedIds.has(dismissedId(query, o.storeId, o.title)) && !matchesHiddenKeyword(keywords, query, o.title),
      ),
    [state.offers, dismissedIds, keywords, query],
  )
  const matchedCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const { offer, onlineOption } of combinePurchaseOptionCards(rankOffers(matchableOffers, parseQuery(query || ' '), options).exact)) {
      counts.set(offer.sourceId, (counts.get(offer.sourceId) ?? 0) + 1)
      if (onlineOption && onlineOption.sourceId !== offer.sourceId) {
        counts.set(onlineOption.sourceId, (counts.get(onlineOption.sourceId) ?? 0) + 1)
      }
    }
    return counts
  }, [matchableOffers, query, options])
  // Hidden results only lists (and restores) items/keywords from this exact search, since both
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
  const cards = useMemo(() => combinePurchaseOptionCards(ranked.exact), [ranked.exact])

  const getHideWordCount = (word: string) => {
    const rule = hideKeyword([], query, word)
    return cards.filter(({ offer }) => matchesHiddenKeyword(rule, query, offer.title)).length
  }

  const sortedKeywords = useMemo(() => {
    if (keywordsHere.length === 0) return []
    const candidates = rankOffers(
      activeOffers.filter((o) => !dismissedIds.has(dismissedId(query, o.storeId, o.title))),
      parseQuery(query || ' '),
      options,
    )
    const counts = new Map(keywordsHere.map((k) => [k.id, 0]))
    for (const { offer } of combinePurchaseOptionCards(candidates.exact)) {
      for (const keyword of keywordsHere) {
        if (matchesHiddenKeyword([keyword], query, offer.title)) {
          counts.set(keyword.id, (counts.get(keyword.id) ?? 0) + 1)
        }
      }
    }
    return keywordsHere
      .map((keyword) => ({ ...keyword, count: counts.get(keyword.id) ?? 0 }))
      .sort((a, b) => Number(a.count === 0) - Number(b.count === 0))
  }, [activeOffers, dismissedIds, query, options, keywordsHere])

  const handleDismiss = (
    o: { storeId: string; storeName: string; title: string },
    onlineOption?: { storeId: string; storeName: string; title: string },
  ) => {
    const offers = onlineOption ? [o, onlineOption] : [o]
    updateDismissed((list) =>
      offers.reduce((entries, offer) => dismiss(entries, query, offer.storeId, offer.storeName, offer.title), list),
    )
    const id = dismissedId(query, o.storeId, o.title)
    const itemIds = [...new Set(offers.map((offer) => dismissedId(query, offer.storeId, offer.title)))]
    setUndo({ kind: 'item', id, itemIds, label: `“${o.title}” from ${o.storeName}` })
    window.setTimeout(() => setUndo((cur) => (cur?.id === id ? null : cur)), 5000)
  }

  const handleHideWord = (word: string) => {
    updateKeywords((list) => hideKeyword(list, query, word))
    const id = keywordId(query, word)
    setUndo({ kind: 'keyword', id, label: `all “${word}” results` })
    window.setTimeout(() => setUndo((cur) => (cur?.id === id ? null : cur)), 5000)
  }

  const handleAddToBasket = (offer?: (typeof ranked.exact)[number]) => {
    const constraints: BasketItemConstraints = offer
      ? offer.volumeL == null
        ? { storeId: offer.storeId }
        : { storeId: offer.storeId, volumeL: offer.volumeL }
      : basketSizeConstraints(options.sizeFilter)
    const change: { value: 'added' | 'unchanged' | 'updated' } = { value: 'unchanged' }
    updateBasket((list) => {
      const result = setBasketItem(list, query, constraints)
      change.value = result.change
      return result.items
    })
    const sizes = basketVolumes(constraints ?? {})
    const constraintLabel = `${offer ? `${offer.storeName} only` : 'any store'} · ${sizes.length
      ? sizes.map((size) => formatVolume(size)).join(' / ')
      : 'any size'}`
    setBasketNotice({
      query,
      message: change.value === 'added'
        ? `Added ${query} to basket · ${constraintLabel}`
        : change.value === 'updated'
          ? `Updated ${query} in basket · ${constraintLabel}`
          : `${query} is already in basket · ${constraintLabel}`,
    })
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
    if (!query) return
    if (best) {
      updateHistory((list) =>
        recordBest(list, query, {
          storeName: best.storeName,
          perL: best.effectivePerL,
          price: best.price,
          volumeL: best.volumeL,
        }),
      )
    } else if (state.done && !state.error) {
      updateHistory((list) => recordBest(list, query, undefined))
    }
  }, [state.done, state.error, query, best, updateHistory])

  const perLOf = (o: (typeof ranked.exact)[number]) => (options.includeShipping ? o.effectivePerL : o.shelfPerL)
  const barMax = Math.max(0, ...ranked.exact.map((o) => perLOf(o) ?? 0)) || null
  const visible = showAll ? cards : cards.slice(0, PAGE)
  const oldest = state.sources.reduce<string | null>(
    (acc, s) => (s.cached && s.fetchedAt && (!acc || s.fetchedAt < acc) ? s.fetchedAt : acc),
    null,
  )
  const loading = !state.done

  return (
    <main className="max-w-2xl mx-auto px-2 pt-2 pb-2 space-y-2">
      <div className={query ? 'space-y-2' : undefined}>
        <SearchBox key={query} initialValue={query} history={history} busy={loading} onSearch={runSearch} />

        {query && (
          <>
            <SourceStatusBar
              sources={state.sources}
              disabled={disabledSources}
              onDisabledChange={setDisabledSources}
              matchedCounts={matchedCounts}
            />
            {state.error && <ErrorAlert message={state.error} />}
            {basketNotice?.query === query && (
              <div role="status" className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                <span>{basketNotice.message}</span>
                <Link
                  href="/basket"
                  className="shrink-0 font-semibold text-emerald-800 underline hover:text-emerald-900"
                >
                  View basket
                </Link>
              </div>
            )}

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
                <ResultsToolbar
                  query={query}
                  count={cards.length}
                  sizes={ranked.sizes}
                  options={options}
                  onChange={setOptions}
                  onAddToBasket={() => handleAddToBasket()}
                />
                {visible.map(({ offer: o, onlineOption }, i) => (
                  <OfferCard
                    key={o.key}
                    offer={o}
                    onlineOption={onlineOption}
                    rank={i + 1}
                    options={options}
                    range={ranked.perLRange}
                    barMax={barMax}
                    onDismiss={(offer) => handleDismiss(offer, onlineOption)}
                    onHideWord={handleHideWord}
                    getHideWordCount={getHideWordCount}
                    onAddToBasket={(offer) => handleAddToBasket(offer)}
                  />
                ))}
                {!showAll && cards.length > PAGE && (
                  <button
                    type="button"
                    onClick={() => setShowAll(true)}
                    className="w-full text-center text-sm text-indigo-600 hover:underline"
                  >
                    Show all {cards.length}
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
              title="No matching offers"
              description={
                disabledSources.size > 0
                  ? 'Some stores are switched off in the filter above — turn them back on to see their offers.'
                  : dismissedHere.length > 0 || keywordsHere.length > 0
                    ? 'You have hidden items or keywords for this search. Review them in Hidden results below.'
                    : 'Try a shorter or differently spelled product name.'
              }
            />
          )}

          {(dismissedHere.length > 0 || keywordsHere.length > 0) && (
            <section aria-label="Hidden results" className="space-y-2 text-xs text-gray-500">
              <h2 className="font-semibold uppercase tracking-wide text-gray-400">Hidden results</h2>
              <ul className="space-y-1">
                {sortedKeywords.map((k) => (
                  <li key={k.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      Keyword · &ldquo;{k.keyword}&rdquo; ·{' '}
                      {k.count === 0
                        ? 'no current matches'
                        : `${k.count} ${k.count === 1 ? 'item' : 'items'} hidden`}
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

          {state.done && state.sources.length > 0 && (
            <footer className="flex items-start justify-between gap-3 text-xs text-gray-400 pt-2 border-t border-gray-200">
              <span>
                {oldest ? `Some prices cached ${timeAgo(oldest)}` : 'Fresh prices'} · delivery fees are estimates;
                confirm at checkout.
              </span>
              <button type="button" onClick={() => setNonce((n) => n + 1)} className="shrink-0 whitespace-nowrap text-indigo-600 hover:underline">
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
                if (undo.kind === 'item') updateDismissed((list) => (undo.itemIds ?? [undo.id]).reduce(restore, list))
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
