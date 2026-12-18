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
  shelfPriceEstimateEligible: false,
  ...o,
})

describe('matchCandidates', () => {
  it('keeps the best shelf price per litre per store rather than the cheapest bottle', () => {
    const result = matchCandidates('Campari', [
      offer({ storeId: 'drinkas', title: 'Campari Bitter 1l', price: 23.99 }),
      offer({ storeId: 'drinkas', title: 'Campari Bitter 0.7l', price: 18.99, volumeL: 0.7 }),
      offer({ storeId: 'gerimas', title: 'CAMPARI Bitter 1L', price: 24.99 }),
      offer({ storeId: 'gerimas', title: 'Cynar 0.7L', price: 18 }),
      offer({ storeId: 'rimi', title: 'Campari 1l', price: 15, inStock: false }),
    ])
    expect(result.candidates.map((candidate) => [candidate.storeId, candidate.price])).toEqual([
      ['drinkas', 23.99],
      ['gerimas', 24.99],
    ])
  })

  it('filters by selected size before choosing a store candidate and retains all available sizes', () => {
    const offers = [
      offer({ title: 'Amaro Averna 1L', price: 30.39 }),
      offer({ title: 'Amaro Averna 700ml', price: 23.99, volumeL: 0.7 }),
      offer({ title: 'Amaro Averna 2L', price: 40, volumeL: 2, inStock: false }),
      offer({ title: 'Campari 3L', volumeL: 3 }),
    ]
    expect(matchCandidates('Amaro Averna', offers).candidates[0]).toMatchObject({ price: 30.39, volumeL: 1, pricePerL: 30.39 })
    const selected = matchCandidates('Amaro Averna', offers, 0.7)
    expect(selected.sizes).toEqual([0.7, 1])
    expect(selected.candidates).toHaveLength(1)
    expect(selected.candidates[0]).toMatchObject({ volumeL: 0.7, price: 23.99 })
    expect(matchCandidates('Amaro Averna', offers, 1).candidates[0].volumeL).toBe(1)
    expect(matchCandidates('Amaro Averna', offers, 2).candidates).toEqual([])
  })

  it('matches query variants within the selected retailer and size preferences', () => {
    const matched = matchCandidates('Campari', [
      offer({ storeId: 'drinkas', title: 'Campari Orange 1L', price: 22 }),
      offer({ storeId: 'drinkas', title: 'Campari Bitter 700ml', volumeL: 0.7, price: 20 }),
      offer({ storeId: 'gerimas', title: 'Campari Bitter 1L', price: 10 }),
    ], 1, 1, 'drinkas')

    expect(matched.candidates.map((candidate) => [candidate.storeId, candidate.title, candidate.volumeL])).toEqual([
      ['drinkas', 'Campari Orange 1L', 1],
    ])
  })

  it('uses total pack volume for unit price and lower purchase price to break ties', () => {
    const result = matchCandidates('Campari', [
      offer({ price: 25 }),
      offer({ title: 'Campari 6x700ml', volumeL: 0.7, packCount: 6, price: 84 }),
      offer({ title: 'Campari 2L', volumeL: 2, price: 40 }),
    ])
    expect(result.candidates[0]).toMatchObject({ volumeL: 2, price: 40, packCount: 1, pricePerL: 20 })
    const pack = matchCandidates('Campari', [
      offer({ price: 25 }),
      offer({ title: 'Campari 6x700ml', volumeL: 0.7, packCount: 6, price: 84 }),
    ])
    expect(pack.candidates[0].packCount).toBe(6)
    expect(pack.candidates[0].pricePerL).toBeCloseTo(20)
    expect(optimizeBasket([pack], null)[0].allocations[0].items[0].packCount).toBe(6)
    const tied = matchCandidates('Campari', [
      offer({ price: 20 }),
      offer({ title: 'Campari 500ml', volumeL: 0.5, price: 10 }),
    ])
    expect(tied.candidates[0]).toMatchObject({ price: 10, pricePerL: 20 })
  })

  it('chooses best €/L per store only within the allowed size set', () => {
    const offers = [
      offer({ title: 'Campari 500ml', price: 5, volumeL: 0.5, channel: 'offline' }),
      offer({ title: 'Campari 700ml', price: 16, volumeL: 0.7 }),
      offer({ price: 20 }),
      offer({ storeId: 'gerimas', title: 'Campari 700ml', price: 12, volumeL: 0.7 }),
      offer({ storeId: 'gerimas', price: 19 }),
      offer({ storeId: 'rimi', volumeL: null, title: 'Campari', price: 1 }),
    ]
    const matched = matchCandidates('Campari', offers, [0.7, 1], 2)
    expect(matched.sizes).toEqual([0.5, 0.7, 1])
    expect(matched.candidates.map((c) => [c.storeId, c.volumeL, c.price])).toEqual([
      ['gerimas', 0.7, 12],
      ['drinkas', 1, 20],
    ])
    const [plan] = optimizeBasket([matched], null)
    expect(plan.allocations[0].items[0]).toMatchObject({ volumeL: 0.7, quantity: 2, lineTotal: 24 })
    expect(matchCandidates('Campari', offers, [2, 3]).candidates).toEqual([])
    expect(matchCandidates('Campari', offers, [0.7, 2]).candidates).toHaveLength(2)
    expect(matchCandidates('Campari', offers, [0.7, 1], 1, 'drinkas').candidates)
      .toMatchObject([{ storeId: 'drinkas', volumeL: 1 }])
  })

  it('prefers known unit prices and uses unknown-volume offers only when size is unrestricted', () => {
    const offers = [
      offer({ title: 'Campari unknown', volumeL: null, price: 1 }),
      offer({ price: 25 }),
      offer({ storeId: 'gerimas', title: 'Campari unknown', volumeL: null, price: 10 }),
      offer({ storeId: 'gerimas', title: 'Campari other unknown', volumeL: null, price: 9 }),
    ]
    expect(matchCandidates('Campari', offers).candidates.map((candidate) => candidate.price)).toEqual([25, 9])
    expect(matchCandidates('Campari', offers, 1).candidates.map((candidate) => candidate.price)).toEqual([25])
  })

  it('keeps observed shelf and online routes as separate candidates', () => {
    const result = matchCandidates('Campari', [
      offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 1l', price: 19.99, channel: 'offline' }),
      offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 1l', price: 21.99, channel: 'online' }),
    ])
    expect(result.candidates.map((candidate) => [candidate.storeId, candidate.channel, candidate.price])).toEqual([
      ['maxima', 'offline', 19.99],
      ['maxima', 'online', 21.99],
    ])
  })

  it('keeps an online route when the selected size has no observed shelf price', () => {
    const result = matchCandidates('Campari', [
      offer({ storeId: 'maxima', title: 'Campari 700ml', price: 17.99, volumeL: 0.7, channel: 'offline' }),
      offer({ storeId: 'maxima', title: 'Campari 1l', price: 21.99, volumeL: 1, channel: 'online' }),
    ], 1)
    expect(result.candidates.map((candidate) => [candidate.storeId, candidate.channel, candidate.volumeL])).toEqual([
      ['maxima', 'online', 1],
    ])
    expect(result.sizes).toEqual([0.7, 1])
  })

  it('preserves the PROMO shelf-estimate channel and source channel in the basket plan', () => {
    const result = matchCandidates('Campari', [
      offer({
        storeId: 'epromo',
        storeName: 'Promo Cash&Carry',
        sourceId: 'smartakcija',
        title: 'Campari Bitter 1l',
        price: 20,
        channel: 'offline',
        originalChannel: 'online',
        shelfPriceEstimate: true,
      }),
    ])
    expect(result.candidates).toMatchObject([
      { channel: 'offline', originalChannel: 'online', shelfPriceEstimate: true },
    ])
    const [plan] = optimizeBasket([result], null)
    expect(plan.allocations[0].channel).toBe('offline')
    expect(plan.allocations[0].items[0]).toMatchObject({
      originalChannel: 'online',
      shelfPriceEstimate: true,
    })
  })

  it('keeps an estimated walk-in route alongside the actual online route when no shelf observation exists', () => {
    const result = matchCandidates('Campari', [
      offer({
        storeId: 'rimi',
        storeName: 'Rimi',
        title: 'Campari Bitter 1l',
        price: 20,
        shelfPriceEstimateEligible: true,
      }),
    ])
    expect(result.candidates.map((candidate) => [candidate.channel, candidate.originalChannel, candidate.shelfPriceEstimate])).toEqual([
      ['offline', 'online', true],
      ['online', undefined, undefined],
    ])
    const [plan] = optimizeBasket([result], null)
    expect(plan.allocations[0].channel).toBe('offline')
    expect(plan.allocations[0].items[0]).toMatchObject({
      originalChannel: 'online',
      shelfPriceEstimate: true,
    })
  })

  it('restricts a locked item to its selected retailer while preserving both available channels', () => {
    const result = matchCandidates('Campari', [
      offer({ storeId: 'maxima', price: 19.99, channel: 'offline' }),
      offer({ storeId: 'maxima', price: 21.99, channel: 'online' }),
      offer({ storeId: 'drinkas', price: 18 }),
    ], 1, 1, 'maxima')
    expect(result.candidates.map((candidate) => [candidate.storeId, candidate.channel])).toEqual([
      ['maxima', 'offline'],
      ['maxima', 'online'],
    ])
  })

  it('returns no candidates when nothing matches', () => {
    expect(matchCandidates('Giffard Caribbean Pineapple', [offer({ title: 'Giffard Creme Banane', price: 17.99 })]).candidates).toEqual([])
  })
})

describe('storeFee', () => {
  it('is always free for offline (walk-in shelf) offers, regardless of the store’s online policy', () => {
    expect(storeFee('maxima', 5, 'Vilnius', 'offline')).toEqual({ fee: 0, mode: 'store' })
    expect(storeFee('balticxl', 5, 'Vilnius', 'offline')).toEqual({ fee: 0, mode: 'store' })
    expect(storeFee('amberdrinks', 5, 'Vilnius', 'offline')).toEqual({ fee: 0, mode: 'store' })
  })

  it('waives the fee once the subtotal clears freeOver', () => {
    expect(storeFee('gerimas', 20, null, 'online')).toEqual({ fee: 4.99, mode: 'delivery' })
    expect(storeFee('gerimas', 80, null, 'online')).toEqual({ fee: 0, mode: 'delivery' })
  })

  it('prefers free pickup over courier when the store has one in the user’s city', () => {
    expect(storeFee('amberdrinks', 20, 'Vilnius', 'online')).toEqual({ fee: 0, mode: 'pickup' })
    expect(storeFee('amberdrinks', 20, 'Kaunas', 'online')).toEqual({ fee: 5, mode: 'delivery' })
  })

  it('returns null when no fulfilment route meets the store’s minimum order', () => {
    expect(storeFee('balticxl', 29.99, null, 'online')).toBeNull()
    expect(storeFee('balticxl', 29.99, 'Vilnius', 'online')).toEqual({ fee: 0, mode: 'pickup' })
    expect(storeFee('balticxl', 55, 'Vilnius', 'online')).toEqual({ fee: 0, mode: 'pickup' })
  })

  it('uses the verified Vynoteka delivery and pickup rules without charging for shelf estimates', () => {
    expect(storeFee('vynoteka', 10, 'Vilnius', 'online')).toEqual({ fee: 0, mode: 'pickup' })
    expect(storeFee('vynoteka', 4, 'Vilnius', 'online')).toBeNull()
    expect(storeFee('vynoteka', 20, null, 'online')).toEqual({ fee: 2.99, mode: 'delivery' })
    expect(storeFee('vynoteka', 51, null, 'online')).toEqual({ fee: 0, mode: 'delivery' })
    expect(storeFee('epromo', 10, null, 'offline')).toEqual({ fee: 0, mode: 'store' })
  })
})

describe('optimizeBasket', () => {
  it('keeps the large-basket fallback focused on checkout cost rather than unit-price ordering', () => {
    const items = Array.from({ length: 18 }, (_, index) => {
      const query = `Campari ${index}`
      return matchCandidates(query, [
        offer({ title: query, price: 20, channel: 'offline' }),
        offer({ storeId: 'gerimas', title: query, price: 12, volumeL: 0.5, channel: 'offline' }),
      ])
    })
    const [plan] = optimizeBasket(items, 'Vilnius')
    expect(plan.total).toBe(216)
    expect(plan.storeCount).toBe(1)
    expect(plan.allocations[0].storeId).toBe('gerimas')
  })

  it('keeps the entire requested quantity at one store and applies minimum orders to the line total', () => {
    const offers = [
      offer({ title: 'Amaro Averna 1L', price: 30.39 }),
      offer({ storeId: 'balticxl', title: 'Amaro Averna 1L', price: 29.99 }),
    ]
    const [single] = optimizeBasket([matchCandidates('Amaro Averna', offers, 1)], null)
    expect(single.allocations[0].storeId).toBe('drinkas')
    const [double] = optimizeBasket([matchCandidates('Amaro Averna', offers, 1, 2)], 'Vilnius')
    expect(double.storeCount).toBe(1)
    expect(double.total).toBe(59.98)
    expect(double.allocations[0]).toMatchObject({
      storeId: 'balticxl', subtotal: 59.98, fee: 0,
      items: [{ quantity: 2, price: 29.99, lineTotal: 59.98 }],
    })
  })

  it('uses quantities for free-delivery thresholds and charges delivery only once per store', () => {
    const offers = [offer({ title: 'Amaro Averna 1L', price: 30.39 })]
    const [below] = optimizeBasket([matchCandidates('Amaro Averna', offers, 1, 9)], 'Vilnius')
    expect(below.allocations[0]).toMatchObject({ subtotal: 273.51, fee: 4.99 })
    expect(below.total).toBe(278.5)
    const [above] = optimizeBasket([matchCandidates('Amaro Averna', offers, 1, 10)], 'Vilnius')
    expect(above.allocations[0]).toMatchObject({ subtotal: 303.9, fee: 0 })
    expect(above.total).toBe(303.9)
  })

  it('multiplies complete multipacks and offline lines without delivery charges', () => {
    const packs = matchCandidates('Campari', [
      offer({ storeId: 'maxima', channel: 'offline', packCount: 6, volumeL: 0.7, price: 84 }),
    ], 0.7, 2)
    const [plan] = optimizeBasket([packs], 'Vilnius')
    expect(plan.total).toBe(168)
    expect(plan.allocations[0]).toMatchObject({
      fee: 0, items: [{ price: 84, packCount: 6, quantity: 2, lineTotal: 168 }],
    })
    expect(packs.candidates[0].pricePerL).toBeCloseTo(20)
  })

  it('minimises checkout total across stores after selecting their best unit-price offers', () => {
    const candidates = matchCandidates('Amaro Averna', [
      offer({ title: 'Amaro Averna 1L', price: 30.39 }),
      offer({ title: 'Amaro Averna 700ml', volumeL: 0.7, price: 23.99 }),
      offer({ storeId: 'gerimas', title: 'Amaro Averna 700ml', volumeL: 0.7, price: 24 }),
      offer({ storeId: 'balticxl', title: 'Amaro Averna 1L', price: 29.99 }),
    ])
    expect(candidates.candidates.map((candidate) => candidate.price)).toEqual([29.99, 30.39, 24])
    const [plan] = optimizeBasket([candidates], 'Vilnius')
    expect(plan.total).toBe(28.99)
    expect(plan.allocations[0].storeId).toBe('gerimas')
    const selected = matchCandidates('Amaro Averna', [
      offer({ title: 'Amaro Averna 1L', price: 30.39 }),
      offer({ title: 'Amaro Averna 700ml', volumeL: 0.7, price: 23.99 }),
      offer({ storeId: 'balticxl', title: 'Amaro Averna 1L', price: 29.99 }),
    ], 1)
    expect(optimizeBasket([selected], 'Vilnius')[0].total).toBe(29.99)
  })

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
    expect(plans[0].total).toBeCloseTo(118.8, 2)
    expect(plans[0].allocations.map((allocation) => allocation.storeId).sort()).toEqual(['amberdrinks', 'drinkas', 'gerimas'])
    expect(plans[0].allocations.find((allocation) => allocation.storeId === 'balticxl')).toBeUndefined()
  })

  it('also offers a fewer-stores alternative when it is not already cheapest', () => {
    const plans = optimizeBasket(items(), 'Vilnius')
    const simplest = plans.find((plan) => plan.storeCount < plans[0].storeCount)
    expect(simplest).toBeDefined()
    expect(simplest!.total).toBeCloseTo(121.8, 2)
  })

  it('treats a chain’s offline shelf price and online webshop price as separate allocations', () => {
    const candidates = [
      matchCandidates('Campari', [
        offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 1l', price: 19.99, channel: 'offline' }),
        offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 1l', price: 19.99, channel: 'online' }),
      ]),
    ]
    const [plan] = optimizeBasket(candidates, 'Vilnius')
    expect(plan.total).toBeCloseTo(19.99, 2)
    expect(plan.allocations[0].channel).toBe('offline')
    expect(plan.allocations[0].feeMode).toBe('store')
  })

  it('ignores items nobody carries and reports an empty plan list when nothing is findable', () => {
    const candidates = [matchCandidates('Giffard Caribbean Pineapple', [])]
    expect(optimizeBasket(candidates, 'Vilnius')).toEqual([])
  })
})
