import type { MatchResult, ParsedQuery } from './match'
import { matchOffer } from './match'
import { getStore } from './stores'
import type { Offer, PickupLocation } from './types'

export type SortMode = 'perL' | 'total'

const FULL_SIZE_L = 0.5
export const ESTIMATED_DELIVERY_FEE = 4.99

export type RankOptions = {
  includeShipping: boolean
  /** Bottle sizes to keep (litres); empty means any size. */
  sizeFilter: number[]
  sort: SortMode
  /** Where the user lives; a store's free/cheapest pickup there is always preferred over courier delivery. */
  city: string | null
}

export const DEFAULT_CITY = 'Vilnius'

export const DEFAULT_RANK_OPTIONS: RankOptions = {
  includeShipping: false,
  sizeFilter: [],
  sort: 'perL',
  city: DEFAULT_CITY,
}

export type Fulfilment = 'delivery' | 'pickup' | 'store'

export type RankedOffer = Offer & {
  key: string
  match: MatchResult
  totalL: number | null
  shelfPerL: number | null
  /** How the price is obtained in the ranking: courier, click & collect in the user's city, or a shelf price. */
  fulfilment: Fulfilment
  shipping: number
  /** True when the store's delivery fee is unknown and `shipping` is a typical-fee estimate. */
  shippingEstimated: boolean
  /** Courier cost, kept even when pickup wins so the card can show the alternative. */
  deliveryCost: number
  /** Pickup point in the user's city, if the store has one. */
  pickupHere: PickupLocation | null
  /** Cities with pickup when none is in the user's city (e.g. "Kaunas"). */
  pickupElsewhere: string[]
  effectiveTotal: number
  effectivePerL: number | null
  discountPct: number | null
  toFreeShipping: number | null
  belowMinOrder: number | null
}

export type RankedResults = {
  exact: RankedOffer[]
  related: RankedOffer[]
  bestValue: RankedOffer | null
  lowestTotal: RankedOffer | null
  sizes: number[]
  perLRange: { min: number; max: number } | null
}

export function shippingFor(offer: Offer): number | null {
  if (offer.channel === 'offline') return 0
  const { deliveryFee, freeOver, smallBasket } = getStore(offer.storeId).shipping
  if (freeOver != null && offer.price >= freeOver) return 0
  if (deliveryFee == null) return null
  const small = smallBasket && offer.price < smallBasket.under ? smallBasket.fee : 0
  return round2(deliveryFee + small)
}

const cityKey = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()

export function pickupIn(storeId: string, city: string | null): PickupLocation | null {
  const pickup = getStore(storeId).shipping.pickup
  if (!pickup || !city) return null
  return pickup.locations.find((l) => cityKey(l.city) === cityKey(city)) ?? null
}

export function enrichOffer(offer: Offer, match: MatchResult, opts: RankOptions = DEFAULT_RANK_OPTIONS): RankedOffer {
  const totalL = offer.volumeL != null ? offer.volumeL * offer.packCount : null
  const policy = getStore(offer.storeId).shipping
  const online = offer.channel === 'online'
  const knownShipping = shippingFor(offer)
  // Unknown fees get a typical LT delivery price so they don't win by pretending to be free.
  const deliveryCost = knownShipping ?? ESTIMATED_DELIVERY_FEE
  const pickupHere = online ? pickupIn(offer.storeId, opts.city) : null
  const pickupElsewhere =
    online && !pickupHere && policy.pickup ? policy.pickup.locations.map((l) => l.city) : []
  const usePickup = pickupHere != null && policy.pickup!.fee <= deliveryCost

  const fulfilment: Fulfilment = !online ? 'store' : usePickup ? 'pickup' : 'delivery'
  const shipping = fulfilment === 'pickup' ? policy.pickup!.fee : deliveryCost
  const minOrder = fulfilment === 'pickup' ? policy.pickup!.minOrder : policy.minOrder
  const effectiveTotal = offer.price + shipping
  const discountPct =
    offer.regularPrice != null && offer.regularPrice > offer.price
      ? Math.round((1 - offer.price / offer.regularPrice) * 100)
      : null
  return {
    ...offer,
    key: `${offer.sourceId}:${offer.storeId}:${offer.url ?? ''}:${offer.title}:${offer.volumeL}:${offer.price}`,
    match,
    totalL,
    shelfPerL: totalL ? offer.price / totalL : null,
    fulfilment,
    shipping,
    shippingEstimated: fulfilment === 'delivery' && knownShipping == null,
    deliveryCost,
    pickupHere,
    pickupElsewhere,
    effectiveTotal,
    effectivePerL: totalL ? effectiveTotal / totalL : null,
    discountPct,
    toFreeShipping:
      fulfilment === 'delivery' && policy.freeOver != null && offer.price < policy.freeOver
        ? round2(policy.freeOver - offer.price)
        : null,
    belowMinOrder: online && minOrder != null && offer.price < minOrder ? minOrder : null,
  }
}
const round2 = (n: number) => Math.round(n * 100) / 100

export function sortValue(o: RankedOffer, opts: RankOptions): number | null {
  if (opts.sort === 'total') return opts.includeShipping ? o.effectiveTotal : o.price
  return opts.includeShipping ? o.effectivePerL : o.shelfPerL
}

export function compareOffers(a: RankedOffer, b: RankedOffer, opts: RankOptions): number {
  if (a.inStock !== b.inStock) return a.inStock ? -1 : 1
  const va = sortValue(a, opts)
  const vb = sortValue(b, opts)
  if (va == null && vb == null) return a.price - b.price
  if (va == null) return 1
  if (vb == null) return -1
  return va - vb
}

/** Drop offers that are the same product at the same store reported by two sources. */
export function dedupeOffers(offers: Offer[]): Offer[] {
  const seen = new Map<string, Offer>()
  for (const o of offers) {
    const key = `${o.storeId}|${o.channel}|${o.volumeL}|${o.price}`
    if (!seen.has(key)) seen.set(key, o)
  }
  return [...seen.values()]
}

export function rankOffers(offers: Offer[], query: ParsedQuery, opts: RankOptions): RankedResults {
  const enriched: RankedOffer[] = []
  const keyCounts = new Map<string, number>()
  for (const offer of dedupeOffers(offers)) {
    const match = matchOffer(query, offer.title, offer.volumeL, offer.packCount)
    if (!match) continue
    const ranked = enrichOffer(offer, match, opts)
    // Aggregator rows can share a search-page URL, so make keys unique.
    const n = keyCounts.get(ranked.key) ?? 0
    keyCounts.set(ranked.key, n + 1)
    if (n > 0) ranked.key = `${ranked.key}#${n}`
    enriched.push(ranked)
  }

  // Minis/samples (e.g. a 50 ml Campari) clutter the list and can even look like "the cheapest bottle"
  // by raw price. Move them into "related" — but only when a full-size alternative actually exists for
  // this query; if every result is small (e.g. a product that only ever comes in minis), show them as-is.
  const hasFullSize = enriched.some((o) => o.match.kind === 'exact' && o.volumeL != null && o.volumeL >= FULL_SIZE_L)
  if (hasFullSize) {
    for (const o of enriched) {
      if (o.match.kind === 'exact' && o.volumeL != null && o.volumeL < FULL_SIZE_L) {
        o.match = { ...o.match, kind: 'related', reason: 'small bottle' }
      }
    }
  }

  const filtered = enriched.filter((o) => {
    if (opts.sizeFilter.length === 0) return true
    const v = o.volumeL
    return v != null && opts.sizeFilter.some((s) => Math.abs(v - s) < 0.001)
  })
  const cmp = (a: RankedOffer, b: RankedOffer) => compareOffers(a, b, opts)
  const exact = filtered.filter((o) => o.match.kind === 'exact').sort(cmp)
  const related = filtered.filter((o) => o.match.kind === 'related').sort(cmp)

  const buyable = exact.filter((o) => o.inStock)
  const perLValues = buyable.map((o) => sortPerL(o, opts)).filter((v): v is number => v != null)
  // Prefer full-size bottles so a 50 ml mini doesn't win "cheapest bottle".
  const fullSize = buyable.filter((o) => o.volumeL != null && o.volumeL >= FULL_SIZE_L)
  const lowestTotal =
    [...(fullSize.length ? fullSize : buyable)].sort((a, b) => totalFor(a, opts) - totalFor(b, opts))[0] ?? null

  const sizes = [
    ...new Set(
      enriched.filter((o) => o.match.kind === 'exact' && o.volumeL != null).map((o) => o.volumeL as number),
    ),
  ].sort((a, b) => a - b)

  return {
    exact,
    related,
    bestValue: bestByPerL(buyable, opts),
    lowestTotal,
    sizes,
    perLRange: perLValues.length
      ? { min: Math.min(...perLValues), max: Math.max(...perLValues) }
      : null,
  }
}

const sortPerL = (o: RankedOffer, opts: RankOptions) => (opts.includeShipping ? o.effectivePerL : o.shelfPerL)
const totalFor = (o: RankedOffer, opts: RankOptions) => (opts.includeShipping ? o.effectiveTotal : o.price)

function bestByPerL(offers: RankedOffer[], opts: RankOptions): RankedOffer | null {
  return (
    [...offers]
      .filter((o) => sortPerL(o, opts) != null)
      .sort((a, b) => (sortPerL(a, opts) as number) - (sortPerL(b, opts) as number))[0] ?? null
  )
}

export function formatEur(n: number | null | undefined): string {
  if (n == null) return '—'
  return `€${n.toFixed(2)}`
}

/** 0 = cheapest (green) … 1 = most expensive (red). */
export function priceHeat(value: number | null, range: { min: number; max: number } | null): number | null {
  if (value == null || !range) return null
  if (range.max - range.min < 0.005) return 0
  return Math.min(1, Math.max(0, (value - range.min) / (range.max - range.min)))
}

export function heatColor(t: number | null): string {
  if (t == null) return '#9ca3af'
  const hue = Math.round(140 - 140 * t)
  return `hsl(${hue} 70% 38%)`
}
