import { matchCandidates, optimizeBasket, storeFee } from '@/lib/basket'
import type { BasketItemCandidates } from '@/lib/basket'
import type { Offer } from '@/lib/types'

const offer = (o: Partial<Offer>): Offer => ({
  storeId: 'drinkas',
  storeName: 'Drinkas',
  sourceId: 'drinkas',
  title: 'Campari 1L',
  url: null,
  imageUrl: null,
  price: 20,
  regularPrice: null,
  volumeL: 1,
  packCount: 1,
  abv: 25,
  inStock: true,
  channel: 'online',
  updatedAt: null,
  ...o,
})

describe('matchCandidates', () => {
  it('keeps the cheapest in-stock matching offer per store', () => {
    const result = matchCandidates('Campari', [
      offer({ storeId: 'drinkas', title: 'Campari Bitter 1l', price: 23.99 }),
      offer({ storeId: 'drinkas', title: 'Campari Bitter 0.7l', price: 18.99, volumeL: 0.7 }),
      offer({ storeId: 'gerimas', title: 'CAMPARI Bitter 1L', price: 24.99 }),
      offer({ storeId: 'gerimas', title: 'Cynar 0.7L', price: 18 }), // doesn't match the query
      offer({ storeId: 'rimi', title: 'Campari 1l', price: 15, inStock: false }), // out of stock
    ])
    expect(result.candidates.map((c) => [c.storeId, c.price])).toEqual([
      ['drinkas', 18.99],
      ['gerimas', 24.99],
    ])
  })

  it('keeps online and offline offers from the same chain as separate candidates', () => {
    // Pricelio reports Maxima's webshop and its physical shelf price under the same storeId.
    const result = matchCandidates('Campari', [
      offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 1l', price: 19.99, channel: 'offline' }),
      offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 1l', price: 21.99, channel: 'online' }),
    ])
    expect(result.candidates.map((c) => [c.storeId, c.channel, c.price])).toEqual([
      ['maxima', 'offline', 19.99],
      ['maxima', 'online', 21.99],
    ])
  })

  it('returns no candidates when nothing matches', () => {
    expect(matchCandidates('Giffard Caribbean Pineapple', [offer({ title: 'Giffard Creme Banane', price: 17.99 })]).candidates).toEqual([])
  })
})

describe('storeFee', () => {
  it('is always free for offline (walk-in shelf) offers, regardless of the store’s online policy', () => {
    expect(storeFee('maxima', 5, 'Vilnius', 'offline')).toEqual({ fee: 0, mode: 'store' })
    expect(storeFee('balticxl', 5, 'Vilnius', 'offline')).toEqual({ fee: 0, mode: 'store' }) // even below Baltic XL's online €50 minimum
  })

  it('waives the fee once the subtotal clears freeOver', () => {
    expect(storeFee('gerimas', 20, null, 'online')).toEqual({ fee: 4.99, mode: 'delivery' })
    expect(storeFee('gerimas', 80, null, 'online')).toEqual({ fee: 0, mode: 'free' })
  })

  it('prefers free pickup over courier when the store has one in the user’s city', () => {
    expect(storeFee('amberdrinks', 20, 'Vilnius', 'online')).toEqual({ fee: 0, mode: 'free' })
    expect(storeFee('amberdrinks', 20, 'Kaunas', 'online')).toEqual({ fee: 5, mode: 'delivery' })
  })

  it('returns null when no fulfilment route meets the store’s minimum order', () => {
    // Baltic XL requires a €50 order for both courier and pickup.
    expect(storeFee('balticxl', 29.99, 'Vilnius', 'online')).toBeNull()
    expect(storeFee('balticxl', 55, 'Vilnius', 'online')).toEqual({ fee: 0, mode: 'free' })
  })
})

describe('optimizeBasket', () => {
  const items = (): BasketItemCandidates[] => [
    matchCandidates('Amaro Nonino', [offer({ storeId: 'drinkas', title: 'Amaro Nonino Quintessentia', price: 37.35 })]),
    matchCandidates('Giffard Banane', [
      offer({ storeId: 'amberdrinks', title: 'Giffard Creme Banane', price: 17.99 }),
      offer({ storeId: 'gerimas', title: 'GIFFARD Creme de Banane', price: 20.99 }),
    ]),
    matchCandidates('Amaro Averna', [
      offer({ storeId: 'drinkas', title: 'Averna Amaro Siciliano', price: 23.99 }),
      offer({ storeId: 'balticxl', title: 'Likeris-Amaro Averna', price: 29.99 }),
    ]),
    matchCandidates('Amaro Sfumato Rabarbaro', [offer({ storeId: 'gerimas', title: 'Amaro Sfumato Rabarbaro', price: 29.49 })]),
  ]

  it('finds the cheapest store split, excluding stores whose minimum order is not met alone', () => {
    const plans = optimizeBasket(items(), 'Vilnius')
    // Baltic XL (min order €50) can't fulfil Averna (€29.99) by itself, so it must lose to Drinkas there.
    expect(plans[0].total).toBeCloseTo(118.8, 2)
    expect(plans[0].allocations.map((a) => a.storeId).sort()).toEqual(['amberdrinks', 'drinkas', 'gerimas'])
    expect(plans[0].allocations.find((a) => a.storeId === 'balticxl')).toBeUndefined()
  })

  it('also offers a fewer-stores alternative when it is not already cheapest', () => {
    const plans = optimizeBasket(items(), 'Vilnius')
    const simplest = plans.find((p) => p.storeCount < plans[0].storeCount)
    expect(simplest).toBeDefined()
    expect(simplest!.total).toBeCloseTo(121.8, 2)
  })

  it('ignores items nobody carries and reports an empty plan list when nothing is findable', () => {
    const candidates = [matchCandidates('Giffard Caribbean Pineapple', [])]
    expect(optimizeBasket(candidates, 'Vilnius')).toEqual([])
  })

  it('treats a chain’s offline shelf price and online webshop price as separate allocations', () => {
    // Maxima's Pricelio-reported shelf price (offline, no fee) undercuts its webshop price once
    // the webshop's own delivery fee is added — the optimizer must pick the offline one.
    const candidates = [
      matchCandidates('Campari', [
        offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 1l', price: 19.99, channel: 'offline' }),
        offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 1l', price: 19.99, channel: 'online' }),
      ]),
    ]
    const [plan] = optimizeBasket(candidates, 'Vilnius')
    expect(plan.total).toBeCloseTo(19.99, 2) // no delivery fee added
    expect(plan.allocations[0].channel).toBe('offline')
    expect(plan.allocations[0].feeMode).toBe('store')
  })
})
