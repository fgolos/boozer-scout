import { parseQuery } from './match'
import { DEFAULT_RANK_OPTIONS, ESTIMATED_DELIVERY_FEE, pickupIn, rankOffers, type RankedOffer } from './scoring'
import { getStore } from './stores'
import type { BasketPlan, BasketStoreAllocation, Channel, Offer } from './types'

const round2 = (n: number) => Math.round(n * 100) / 100

export type BasketCandidate = {
  storeId: string
  storeName: string
  homepage: string
  /** 'offline' candidates are walk-in prices, including explicitly marked online-to-shelf estimates. */
  channel: Channel
  price: number
  title: string
  url: string | null
  urlKind?: 'product' | 'search' | 'website'
  volumeL: number | null
  packCount: number
  pricePerL: number | null
  originalChannel?: Channel
  shelfPriceEstimate?: boolean
}

export type BasketItemCandidates = {
  query: string
  quantity: number
  /** Available in-stock bottle sizes before applying the item's size selection. */
  sizes: number[]
  /** Best offer per eligible store route, sorted by unit price then purchase price. */
  candidates: BasketCandidate[]
}

/** Online and offline offers from the same retailer (e.g. Maxima's webshop vs its shelf price) are different fulfilments. */
const storeKey = (storeId: string, channel: Channel) => `${storeId}|${channel}`

/** Prefers an observed shelf price per store; otherwise keeps the online route, respecting store and size selections. */
export function matchCandidates(
  query: string,
  offers: Offer[],
  sizeSelection: number | number[] | null = null,
  quantity = 1,
  storeId?: string,
): BasketItemCandidates {
  const eligible = offers.filter((offer) =>
    offer.inStock &&
    (!storeId || offer.storeId === storeId),
  )
  const ranked = rankOffers(eligible, parseQuery(query), {
    ...DEFAULT_RANK_OPTIONS,
    sizeFilter: sizeSelection == null ? [] : typeof sizeSelection === 'number' ? [sizeSelection] : sizeSelection,
  })
  const storesWithShelfPrice = new Set(
    ranked.exact.filter((o) => o.channel === 'offline').map((o) => o.storeId),
  )
  const byStoreChannel = new Map<string, RankedOffer>()
  for (const o of ranked.exact) {
    if (o.channel === 'online' && storesWithShelfPrice.has(o.storeId)) continue
    const key = storeKey(o.storeId, o.channel)
    const prev = byStoreChannel.get(key)
    const unitPrice = o.shelfPerL ?? Infinity
    const previousUnitPrice = prev?.shelfPerL ?? Infinity
    if (!prev || unitPrice < previousUnitPrice || (unitPrice === previousUnitPrice && o.price < prev.price)) {
      byStoreChannel.set(key, o)
    }
  }
  const candidates = [...byStoreChannel.values()]
    .map((o) => ({
      storeId: o.storeId,
      storeName: getStore(o.storeId).name,
      homepage: getStore(o.storeId).homepage,
      channel: o.channel,
      price: o.price,
      title: o.title,
      url: o.url,
      urlKind: o.urlKind,
      volumeL: o.volumeL,
      packCount: o.packCount,
      pricePerL: o.shelfPerL,
      originalChannel: o.originalChannel,
      shelfPriceEstimate: o.shelfPriceEstimate,
    }))
    .sort((a, b) => (a.pricePerL ?? Infinity) - (b.pricePerL ?? Infinity) || a.price - b.price)
  return { query, quantity, candidates, sizes: ranked.sizes }
}

export type StoreFee = { fee: number; mode: BasketStoreAllocation['feeMode'] }

/**
 * Cheapest way to fulfil `subtotal` worth of goods from one store: courier or, when cheaper and
 * available in `city`, pickup. Offline offers are walk-in shelf purchases — no delivery concept,
 * no minimum order, always free. Returns null if no *online* route's minimum order is met by
 * `subtotal` alone — the store can't be checked out with only these items.
 */
export function storeFee(storeId: string, subtotal: number, city: string | null, channel: Channel): StoreFee | null {
  if (channel === 'offline') return { fee: 0, mode: 'store' }

  const policy = getStore(storeId).shipping
  const pickup = pickupIn(storeId, city)

  let delivery: number | null = null
  if (policy.minOrder == null || subtotal >= policy.minOrder) {
    if (policy.freeOver != null && subtotal >= policy.freeOver) {
      delivery = 0
    } else if (policy.deliveryFee != null) {
      const small = policy.smallBasket && subtotal < policy.smallBasket.under ? policy.smallBasket.fee : 0
      delivery = round2(policy.deliveryFee + small)
    } else {
      delivery = ESTIMATED_DELIVERY_FEE
    }
  }

  let pickupFee: number | null = null
  if (pickup && policy.pickup && (policy.pickup.minOrder == null || subtotal >= policy.pickup.minOrder)) {
    pickupFee = policy.pickup.fee
  }

  if (pickupFee != null && (delivery == null || pickupFee <= delivery)) {
    return { fee: pickupFee, mode: 'pickup' }
  }
  if (delivery != null) return { fee: delivery, mode: 'delivery' }
  return null
}

function planFor(items: BasketItemCandidates[], assignment: BasketCandidate[], city: string | null): BasketPlan | null {
  const byStore = new Map<string, BasketStoreAllocation>()
  for (let i = 0; i < assignment.length; i++) {
    const candidate = assignment[i]
    const quantity = items[i].quantity
    const lineTotal = round2(candidate.price * quantity)
    const key = storeKey(candidate.storeId, candidate.channel)
    const entry =
      byStore.get(key) ??
      ({
        storeId: candidate.storeId,
        storeName: candidate.storeName,
        homepage: candidate.homepage,
        channel: candidate.channel,
        items: [],
        subtotal: 0,
        fee: 0,
        feeMode: candidate.channel === 'offline' ? 'store' : 'delivery',
        total: 0,
      } as BasketStoreAllocation)
    entry.items.push({
      query: items[i].query,
      title: candidate.title,
      price: candidate.price,
      quantity,
      lineTotal,
      url: candidate.url,
      urlKind: candidate.urlKind,
      volumeL: candidate.volumeL,
      packCount: candidate.packCount,
      originalChannel: candidate.originalChannel,
      shelfPriceEstimate: candidate.shelfPriceEstimate,
    })
    entry.subtotal = round2(entry.subtotal + lineTotal)
    byStore.set(key, entry)
  }

  let total = 0
  for (const entry of byStore.values()) {
    const fee = storeFee(entry.storeId, entry.subtotal, city, entry.channel)
    if (!fee) return null // this store's minimum order isn't met by these items alone
    entry.fee = fee.fee
    entry.feeMode = fee.mode
    entry.total = round2(entry.subtotal + fee.fee)
    total += entry.total
  }

  return { allocations: [...byStore.values()].sort((a, b) => b.subtotal - a.subtotal), total: round2(total), storeCount: byStore.size }
}

/** Exhaustive search over every product -> store+channel assignment; exact, but only tractable for small baskets. */
function bruteForcePlans(items: BasketItemCandidates[], city: string | null): BasketPlan[] {
  const plans: BasketPlan[] = []
  const assignment: BasketCandidate[] = []
  function rec(i: number) {
    if (i === items.length) {
      const plan = planFor(items, assignment, city)
      if (plan) plans.push(plan)
      return
    }
    for (const c of items[i].candidates) {
      assignment.push(c)
      rec(i + 1)
      assignment.pop()
    }
  }
  rec(0)
  return plans
}

/**
 * Heuristic fallback for baskets too large to brute-force: send each item to its cheapest
 * store, ignoring cross-item delivery consolidation. Used only beyond `MAX_COMBINATIONS`.
 */
function greedyPlan(items: BasketItemCandidates[], city: string | null): BasketPlan | null {
  return planFor(items, items.map((item) => item.candidates.reduce((best, candidate) =>
    candidate.price < best.price ? candidate : best,
  )), city)
}

// 5 items x ~9 stores (x2 channels for chains sold both online and in-store) is still well under
// a million combinations and runs in well under a second; a generous ceiling before falling back
// to the cheap-but-inexact greedy heuristic.
const MAX_COMBINATIONS = 200_000

/**
 * Finds the cheapest ways to buy the requested quantity of each findable basket item, keeping
 * each line in one store+channel and splitting different lines across stores to
 * minimise price + delivery/pickup fees. Returns up to three plans: the cheapest overall, the
 * cheapest that uses the fewest stores (if different — fewer parcels for a little more money),
 * and the cheapest single-store plan (if the whole basket is available in one place).
 */
export function optimizeBasket(items: BasketItemCandidates[], city: string | null): BasketPlan[] {
  const findable = items.filter((i) => i.candidates.length > 0)
  if (findable.length === 0) return []

  const space = findable.reduce((n, i) => n * i.candidates.length, 1)
  const plans = space <= MAX_COMBINATIONS ? bruteForcePlans(findable, city) : [greedyPlan(findable, city)].filter((p): p is BasketPlan => p != null)
  if (plans.length === 0) return []

  plans.sort((a, b) => a.total - b.total)
  const cheapest = plans[0]
  const result = [cheapest]

  const minStores = Math.min(...plans.map((p) => p.storeCount))
  const simplest = plans.find((p) => p.storeCount === minStores)
  if (simplest && simplest !== cheapest) result.push(simplest)

  const singleStore = plans.find((p) => p.storeCount === 1)
  if (singleStore && !result.includes(singleStore)) result.push(singleStore)

  return result
}
