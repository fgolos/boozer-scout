'use client'

import { useMemo, useState } from 'react'
import Dropdown from '@/components/Dropdown'
import { filterPill } from '@/components/controls'
import { ExternalLinkIcon, fulfilmentIcon } from '@/components/OfferCard'
import EmptyState from '@/components/EmptyState'
import ErrorAlert from '@/components/ErrorAlert'
import { matchCandidates, optimizeBasket, storeFee, type BasketCandidate } from '@/lib/basket'
import { basketSizeConstraints, basketVolumes, removeBasketItem, setBasketItem, type BasketListItem } from '@/lib/basketList'
import { formatVolume } from '@/lib/normalize'
import { formatEur } from '@/lib/scoring'
import { getStore } from '@/lib/stores'
import { useBasketList } from '@/lib/useBasketList'
import { useBasketStream } from '@/lib/useBasketStream'
import { usePrefs } from '@/lib/usePrefs'
import type { BasketLineItem, BasketPlan, BasketStoreAllocation } from '@/lib/types'

function planLabel(plan: BasketPlan, index: number, cheapest: BasketPlan): string {
  if (index === 0) return 'Cheapest overall'
  if (plan.storeCount === 1) return 'Everything in one store'
  const extra = plan.total - cheapest.total
  return `Fewer parcels (+${formatEur(extra)})`
}

const feeLabel = (a: BasketStoreAllocation) => {
  if (a.feeMode === 'store') return 'In store'
  if (a.feeMode === 'pickup') return 'Pickup'
  return 'Delivery'
}

const compareNames = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

const selectedStoreIdFor = (item: BasketListItem) => item.storeId

/** Links to the item's own product/search page when known, falling back to the store's homepage; plain text if neither is known. */
function ItemLink({ item, homepage, storeName }: { item: BasketLineItem; homepage: string; storeName: string }) {
  const destination = item.url || homepage
  const kind = item.url ? (item.urlKind ?? 'product') : 'website'
  const label = `Open ${storeName} ${kind === 'product' ? 'product page' : kind === 'search' ? 'search results' : 'website'} (opens in a new tab)`
  const content = (
    <>
      <span className="min-w-0 inline-flex items-center gap-1">
        <span className="min-w-0 flex flex-col">
          <span className="truncate">
            {item.quantity > 1 && <span className="font-medium">{item.quantity} × </span>}
            {item.title}
            {item.volumeL != null && <span className="text-gray-400"> · {formatVolume(item.volumeL, item.packCount)}</span>}
          </span>
          {item.shelfPriceEstimate && <span className="text-[11px] text-amber-700">Shelf-price estimate</span>}
        </span>
        {destination && <span className="shrink-0 self-center text-gray-400"><ExternalLinkIcon /></span>}
      </span>
      <span className="font-mono tabular-nums shrink-0">{formatEur(item.lineTotal)}</span>
    </>
  )
  if (!destination) return <div className="flex justify-between gap-2 text-sm text-gray-600">{content}</div>
  return (
    <a
      href={destination}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      title={label}
      className="flex justify-between gap-2 text-sm text-gray-600 hover:text-indigo-600"
    >
      {content}
    </a>
  )
}

function PlanCard({ plan, label }: { plan: BasketPlan; label: string }) {
  return (
    <article className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 bg-indigo-50 border-b border-indigo-100">
        <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-500">{label}</p>
          <span className="text-xs text-indigo-500 whitespace-nowrap">
            ·{' '}
            {plan.storeCount} {plan.storeCount === 1 ? 'store' : 'stores'}
          </span>
        </div>
        <p className="shrink-0 text-right font-mono tabular-nums text-lg font-bold text-indigo-900">{formatEur(plan.total)}</p>
      </header>
      <div className="divide-y divide-gray-100">
        {[...plan.allocations].sort((a, b) => compareNames(a.storeName, b.storeName)).map((a) => (
          <section key={`${a.storeId}|${a.channel}`} aria-label={`${a.storeName} order`} className="px-4 py-3">
            <div className="flex items-baseline">
              {a.homepage ? (
                <a href={a.homepage} target="_blank" rel="noopener noreferrer" className="font-semibold text-sm text-indigo-600 hover:underline">
                  {a.storeName} <ExternalLinkIcon />
                </a>
              ) : (
                <h3 className="font-semibold text-sm text-gray-600">{a.storeName}</h3>
              )}
            </div>
            <ul className="mt-1 space-y-0.5">
              {[...a.items].sort((a, b) => compareNames(a.query, b.query)).map((item) => (
                <li key={item.query}>
                  <ItemLink item={item} homepage={a.homepage} storeName={a.storeName} />
                </li>
              ))}
            </ul>
            <dl className="mt-2 text-sm">
              <div className="flex items-baseline justify-end gap-3 text-xs text-gray-500">
                <dt>{feeLabel(a)}</dt>
                <dd className="font-mono tabular-nums">{formatEur(a.fee)}</dd>
              </div>
              <div className="mt-1.5 flex items-baseline justify-end gap-3 border-t border-gray-100 pt-1.5 font-semibold text-gray-900">
                <dt>Store total</dt>
                <dd className="font-mono tabular-nums">{formatEur(a.total)}</dd>
              </div>
            </dl>
          </section>
        ))}
      </div>
    </article>
  )
}

/** Every store+channel that carries this item, so switching the chosen allocation isn't a black box. */
function OtherStores({ candidates, hideStoreHeader = false }: { candidates: BasketCandidate[]; hideStoreHeader?: boolean }) {
  if (candidates.length === 0) return null
  return (
    <table aria-label="Store offers" className="w-full text-sm text-gray-600">
      <thead>
        <tr className="border-b border-gray-100 text-[11px] text-gray-500">
          <th scope="col" className={hideStoreHeader ? 'sr-only' : 'pb-1 text-left font-medium'}>Store</th>
          <th scope="col" className="pb-1 pl-2 text-right font-medium">Volume</th>
          <th scope="col" className="pb-1 pl-2 text-right font-medium whitespace-nowrap">Price, €</th>
          <th scope="col" className="pb-1 pl-2 text-right font-semibold text-gray-900">€/L</th>
        </tr>
      </thead>
      <tbody>
        {candidates.map((c) => {
          const destination = c.url || c.homepage
          const store = <>{fulfilmentIcon(c.channel === 'offline' ? 'store' : 'delivery')} {c.storeName}{c.shelfPriceEstimate && <span className="text-amber-700"> (est.)</span>}</>
          return (
            <tr key={`${c.storeId}|${c.channel}`}>
              <th scope="row" className="py-1 text-left font-normal">
                {destination ? (
                  <a href={destination} target="_blank" rel="noopener noreferrer" className="hover:text-indigo-600 hover:underline" title={`Open ${c.storeName} (opens in a new tab)`}>
                    {store}
                  </a>
                ) : store}
              </th>
              <td className="py-1 pl-2 text-right text-xs text-gray-500 whitespace-nowrap">
                {formatVolume(c.volumeL, c.packCount)}
              </td>
              <td
                className="py-1 pl-2 text-right text-xs font-mono tabular-nums whitespace-nowrap"
              >
                {formatEur(c.price).replace('€', '')}
              </td>
              <td className="py-1 pl-2 text-right font-mono tabular-nums font-bold text-gray-900 whitespace-nowrap">
                {formatEur(c.pricePerL).replace('€', '')}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default function BasketApp() {
  const [items, updateItems] = useBasketList()
  const [input, setInput] = useState('')
  const [prefs] = usePrefs()
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())

  const queries = useMemo(() => items.map((i) => i.query), [items])
  const stream = useBasketStream(queries)

  const candidates = useMemo(
    () => items.map((item) => matchCandidates(
      item.query,
      stream[item.query]?.offers ?? [],
      basketVolumes(item),
      item.quantity,
      selectedStoreIdFor(item),
    )),
    [items, stream],
  )
  const allCandidatesByQuery = useMemo(
    () => new Map(items.map((item) => [
      item.query,
      matchCandidates(
        item.query,
        stream[item.query]?.offers ?? [],
        basketVolumes(item),
        item.quantity,
        undefined,
      ),
    ])),
    [items, stream],
  )
  const candidatesByQuery = useMemo(() => new Map(candidates.map((c) => [c.query, c])), [candidates])
  const plans = useMemo(() => optimizeBasket(candidates, prefs.city), [candidates, prefs.city])
  const missing = useMemo(
    () => candidates.filter((c) => c.candidates.length === 0 && (stream[c.query]?.done ?? false)),
    [candidates, stream],
  )
  const singleItemMinimumOrderBlock = useMemo(() => {
    if (items.length !== 1 || candidates.length !== 1 || candidates[0].candidates.length === 0) return null
    const item = candidates[0]
    const blockers = item.candidates.map((candidate) => {
      const subtotal = candidate.price * item.quantity
      const minOrder = getStore(candidate.storeId).shipping.minOrder
      if (minOrder == null || subtotal >= minOrder || storeFee(candidate.storeId, subtotal, prefs.city, candidate.channel)) {
        return null
      }
      return { storeId: candidate.storeId, storeName: candidate.storeName, minOrder, subtotal }
    })
    if (blockers.some((blocker) => blocker == null)) return null

    const stores = [...new Map(blockers.map((blocker) => [blocker!.storeId, blocker!])).values()]
    if (stores.length !== 1) return 'Matching offers are available, but this item does not meet the stores’ minimum orders. Add items to reach a minimum, or choose another store.'
    const [blocker] = stores
    return `${blocker.storeName} requires a ${formatEur(blocker.minOrder)} minimum order; this item totals ${formatEur(blocker.subtotal)}. Add items to reach the minimum, or choose another store.`
  }, [items.length, candidates, prefs.city])
  const anyBusy = items.length > 0 && items.some((i) => !(stream[i.query]?.done ?? false))
  const errors = items.map((i) => stream[i.query]?.error).filter((e): e is string => !!e)

  const addItem = () => {
    let added = false
    updateItems((list) => {
      const result = setBasketItem(list, input)
      added = result.change !== 'unchanged'
      return result.items
    })
    if (added) setInput('')
  }

  const removeItem = (id: string) => updateItems((list) => removeBasketItem(list, id))
  const clearBasket = () => updateItems(() => [])
  const selectVolume = (id: string, volumeL: number | null) =>
    updateItems((list) => list.map((item) => {
      if (item.id !== id) return item
      const selected = basketVolumes(item)
      const volumes = volumeL == null ? [] : selected.includes(volumeL)
        ? selected.filter((size) => size !== volumeL)
        : [...selected, volumeL]
      const next = { ...item }
      delete next.volumeL
      delete next.volumeLs
      return { ...next, ...basketSizeConstraints(volumes) }
    }))
  const selectStore = (id: string, storeId: string | null) =>
    updateItems((list) => list.map((item) => {
      if (item.id !== id) return item
      if (storeId) return { ...item, storeId }
      const next = { ...item }
      delete next.storeId
      return next
    }))
  const changeQuantity = (id: string, delta: number) =>
    updateItems((list) => list.map((item) => item.id === id ? { ...item, quantity: (item.quantity ?? 1) + delta } : item))
  const toggleExpanded = (query: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(query)) next.delete(query)
      else next.add(query)
      return next
    })

  return (
    <main className="max-w-2xl mx-auto px-2 pt-5 pb-16 space-y-5">
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          addItem()
        }}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Amaro Averna, Giffard Banane…"
          aria-label="Product name"
          className="flex-1 min-w-0 bg-white rounded-xl border border-gray-200 shadow-sm px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
        />
        <button
          type="submit"
          disabled={input.trim().length < 2}
          className="shrink-0 px-4 py-2 bg-indigo-600 text-white rounded-xl font-semibold text-sm shadow-sm hover:bg-indigo-700 disabled:opacity-40 transition"
        >
          Add
        </button>
        {items.length > 0 && (
          <Dropdown label="Basket actions" closeOnSelect trigger={<span className="text-xl leading-none" aria-hidden="true">⋯</span>}>
            <div className="flex min-w-36 flex-col">
              <button
                type="button"
                disabled={items.every((item) => expanded.has(item.query))}
                onClick={() => setExpanded(new Set(queries))}
                className="rounded-lg px-2 py-2 text-left text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                Expand all
              </button>
              <button
                type="button"
                disabled={!items.some((item) => expanded.has(item.query))}
                onClick={() => setExpanded(new Set())}
                className="rounded-lg px-2 py-2 text-left text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                Collapse all
              </button>
              <div className="my-1 border-t border-gray-100" />
              <button type="button" onClick={clearBasket} className="rounded-lg px-2 py-2 text-left text-red-600 hover:bg-red-50">
                Clear basket
              </button>
            </div>
          </Dropdown>
        )}
      </form>

      {items.length > 0 && (
        <div className="space-y-2">
          <ul className="space-y-2">
            {[...items].sort((a, b) => compareNames(a.query, b.query) || a.id.localeCompare(b.id)).map((item) => {
              const s = stream[item.query]
              const matched = candidatesByQuery.get(item.query)
              const allMatched = allCandidatesByQuery.get(item.query)
              const foundStores = new Set(matched?.candidates.map((candidate) => candidate.storeId)).size
              const selectedStoreId = selectedStoreIdFor(item)
              const availableStoreNames = new Map((allMatched?.candidates ?? []).map((candidate) => [candidate.storeId, candidate.storeName]))
              const storeNames = new Map(availableStoreNames)
              if (selectedStoreId && !storeNames.has(selectedStoreId)) {
                storeNames.set(selectedStoreId, getStore(selectedStoreId).name)
              }
              const selectedStoreName = selectedStoreId ? storeNames.get(selectedStoreId) ?? getStore(selectedStoreId).name : null
              const onlyAvailableStoreName = availableStoreNames.size === 1 ? availableStoreNames.values().next().value : null
              const storeLabel = selectedStoreName ?? onlyAvailableStoreName ?? `${availableStoreNames.size} stores`
              const status = !s || !s.done ? 'searching…' : foundStores === 0 ? 'not found' : null
              const isExpanded = expanded.has(item.query)
              const quantity = item.quantity ?? 1
              const selectedSizes = basketVolumes(item)
              const sizes = [...new Set([...(allMatched?.sizes ?? []), ...selectedSizes])].sort((a, b) => a - b)
              const onlyAvailableSizeSelected = sizes.length === 1 && selectedSizes.length === 0
              const storeSelectClass = selectedStoreId
                ? 'border-indigo-300 bg-white text-indigo-900 hover:border-indigo-400'
                : 'border-gray-200 bg-white text-gray-700 hover:border-indigo-300'
              const selectedSizeLabel = selectedSizes.map((size) => formatVolume(size)).join(' / ')
              const sizeLabel = selectedSizeLabel || (sizes.length === 1 ? formatVolume(sizes[0]) : 'Any size')
              const storeSelectValue = selectedStoreId ?? (availableStoreNames.size === 1 ? availableStoreNames.keys().next().value ?? '' : '')
              const showAnyStore = storeNames.size !== 1 || (!!selectedStoreId && availableStoreNames.size === 0)
              return (
                <li key={item.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(item.query)}
                      aria-label={`Options for ${item.query}`}
                      aria-expanded={isExpanded}
                      aria-controls={`options-${item.id}`}
                      className="flex-1 min-w-0 text-left"
                    >
                      <span className="block truncate text-sm font-medium text-gray-700">{item.query}</span>
                      <span className={`block text-xs ${status === 'not found' ? 'text-red-500' : 'text-gray-400'}`}>
                        {sizeLabel} · {storeLabel}{status && ` · ${status}`} {isExpanded ? '▲' : '▼'}
                      </span>
                    </button>
                    <div role="group" aria-label={`Quantity for ${item.query}`} className="flex shrink-0 items-center rounded-full border border-gray-200 text-sm">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${item.query}`}
                        disabled={quantity <= 1}
                        onClick={() => changeQuantity(item.id, -1)}
                        className="h-8 w-8 rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30 disabled:hover:bg-transparent"
                      >
                        −
                      </button>
                      <output aria-label={`Quantity of ${item.query}`} className="min-w-5 text-center font-mono text-gray-700">{quantity}</output>
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${item.query}`}
                        disabled={quantity >= Number.MAX_SAFE_INTEGER}
                        onClick={() => changeQuantity(item.id, 1)}
                        className="h-8 w-8 rounded-full text-gray-500 hover:bg-gray-100 disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${item.query}`}
                      onClick={() => removeItem(item.id)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                    >
                      ×
                    </button>
                  </div>
                  <div id={`options-${item.id}`} hidden={!isExpanded} className="border-t border-gray-100 px-3 py-2.5 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <div className="flex items-center gap-2">
                        <span className="whitespace-nowrap text-xs font-medium text-gray-500">Size:</span>
                        <div role="group" aria-label={`Bottle size for ${item.query}`} className="flex flex-wrap gap-1">
                          {sizes.length !== 1 && (
                            <button
                              type="button"
                              aria-pressed={selectedSizes.length === 0}
                              onClick={() => selectVolume(item.id, null)}
                              className={filterPill(selectedSizes.length === 0)}
                            >
                              Any size
                            </button>
                          )}
                          {sizes.map((size) => (
                            <button
                              key={size}
                              type="button"
                              aria-pressed={selectedSizes.includes(size) || onlyAvailableSizeSelected}
                              onClick={() => selectVolume(item.id, size)}
                              className={filterPill(selectedSizes.includes(size) || onlyAvailableSizeSelected)}
                            >
                              {formatVolume(size)}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="whitespace-nowrap text-xs font-medium text-gray-500">Store:</span>
                        <div className="relative inline-flex max-w-36">
                          <select
                            aria-label={`Store for ${item.query}`}
                            value={storeSelectValue}
                            onChange={(event) => selectStore(item.id, event.target.value || null)}
                            className={`h-[26px] max-w-full appearance-none rounded-full border px-3 pr-8 text-xs font-medium leading-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-1 ${storeSelectClass}`}
                          >
                            {showAnyStore && <option value="">Any store</option>}
                            {[...storeNames].sort((a, b) => a[1].localeCompare(b[1])).map(([storeId, storeName]) => (
                              <option key={storeId} value={storeId}>{storeName}</option>
                            ))}
                          </select>
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-gray-500"
                            aria-hidden="true"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="m7 10 5 5 5-5" />
                          </svg>
                        </div>
                      </div>
                      <a
                        href={`/?q=${encodeURIComponent(item.query)}`}
                        className="ml-auto inline-flex h-7 shrink-0 items-center gap-1 text-xs text-indigo-600 hover:underline"
                        aria-label={`Search for ${item.query}`}
                        title="Search offers"
                      >
                        <span className="hidden sm:inline">Search offers</span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                          <circle cx="10.5" cy="10.5" r="6.5" />
                          <path d="m16 16 4 4" />
                        </svg>
                      </a>
                    </div>
                    <OtherStores candidates={matched?.candidates ?? []} hideStoreHeader={!!selectedStoreId || availableStoreNames.size === 1} />
                    {matched?.candidates.length === 0 && s?.done && (
                      <p className="text-sm text-amber-700">
                        {item.storeId
                          ? `No in-stock offers at ${selectedStoreName}${selectedSizeLabel ? ` for ${selectedSizeLabel}` : ''}. Choose another store or Any store.`
                          : selectedSizeLabel
                            ? `No in-stock offers for ${selectedSizeLabel}. Choose another size or Any size.`
                            : 'No in-stock offers found.'}
                      </p>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {errors.length > 0 && <ErrorAlert message={errors.join(' · ')} />}

      {items.length === 0 ? (
        <EmptyState icon="🛒" title="Your basket is empty" description="Add a few bottles above to compare the cheapest way to buy them all." />
      ) : (
        <>
          {anyBusy && <p className="text-sm text-gray-400">Searching stores for every item…</p>}

          {plans.length > 0 && (
            <section className="space-y-3">
              {missing.length > 0 && <p className="text-sm text-amber-700">Partial basket: plans exclude unavailable items listed below.</p>}
              {plans.map((plan, i) => (
                <PlanCard key={i} plan={plan} label={planLabel(plan, i, plans[0])} />
              ))}
            </section>
          )}

          {!anyBusy && plans.length === 0 && (
            <EmptyState
              title={candidates.some((candidate) => candidate.candidates.length > 0) ? 'Offers found, but no valid order' : 'No combination found'}
              description={
                singleItemMinimumOrderBlock ??
                (candidates.some((candidate) => candidate.candidates.length > 0)
                  ? 'Matching in-stock offers exist, but they cannot form a valid plan with the current store and size selections. Store minimum orders may be the reason; try another store or size, or add items.'
                  : 'None of the added bottles were matched to an in-stock offer yet.')
              }
            />
          )}

          {missing.length > 0 && (
            <section className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <h3 className="text-sm font-semibold text-amber-800">No in-stock offers for selected items</h3>
              <ul className="mt-1 text-sm text-amber-700 list-disc list-inside">
                {missing.map((m) => {
                  const item = items.find((entry) => entry.query === m.query)
                  const storeId = item ? selectedStoreIdFor(item) : undefined
                  const storeName = storeId ? getStore(storeId).name : null
                  const sizeLabel = basketVolumes(item ?? {}).map((size) => formatVolume(size)).join(' / ')
                  return (
                    <li key={m.query}>
                      {m.query}
                      {sizeLabel && ` · ${sizeLabel}`}
                      {storeName && ` · ${storeName} only`}
                    </li>
                  )
                })}
              </ul>
              <p className="mt-1 text-xs text-amber-600">
                Try another size or store in the item&apos;s options, or a shorter or simpler name.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  )
}
