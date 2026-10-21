import { parseQuery } from '@/lib/match'
import { DEFAULT_RANK_OPTIONS, heatColor, priceHeat, rankOffers, shippingFor } from '@/lib/scoring'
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

describe('shippingFor', () => {
  it('is free for offline offers', () => {
    expect(shippingFor(offer({ channel: 'offline' }))).toBe(0)
  })
  it('applies fee below the free threshold and none above', () => {
    expect(shippingFor(offer({ storeId: 'gerimas', price: 20 }))).toBe(4.99)
    expect(shippingFor(offer({ storeId: 'gerimas', price: 80 }))).toBe(0)
  })
  it('adds small-basket fees', () => {
    expect(shippingFor(offer({ storeId: 'maxima', price: 20 }))).toBe(6.49)
    expect(shippingFor(offer({ storeId: 'maxima', price: 50 }))).toBe(2.49)
  })
  it('returns null when the fee is unknown', () => {
    expect(shippingFor(offer({ storeId: 'balticxl', price: 20 }))).toBeNull()
    expect(shippingFor(offer({ storeId: 'some-shop', price: 20 }))).toBeNull()
  })
})

describe('rankOffers', () => {
  const q = parseQuery('Campari')
  const offers = [
    offer({ storeId: 'drinkas', title: 'Campari Bitter 1l', price: 23.99, volumeL: 1 }),
    offer({ storeId: 'gerimas', title: 'CAMPARI Bitter 1L', price: 24.99, volumeL: 1 }),
    offer({ storeId: 'maxima', sourceId: 'pricelio', title: 'Campari 700 ml', price: 19.99, volumeL: 0.7, regularPrice: 24.95, channel: 'offline' }),
    offer({ storeId: 'anereta', title: 'Likeris Campari Bitter Mini', price: 2.9, volumeL: null }),
    offer({ storeId: 'anereta', title: 'Cynar 0.7L', price: 18, volumeL: 0.7 }),
    offer({ storeId: 'rimi', title: 'Campari 1l', price: 15, inStock: false }),
  ]

  it('ranks by effective price per litre including shipping', () => {
    const r = rankOffers(offers, q, DEFAULT_RANK_OPTIONS)
    expect(r.exact.map((o) => o.storeId)).toEqual(['maxima', 'drinkas', 'gerimas', 'rimi'])
    expect(r.bestValue?.storeId).toBe('maxima')
    expect(r.lowestTotal?.storeId).toBe('maxima')
    expect(r.related.map((o) => o.title)).toEqual(['Likeris Campari Bitter Mini'])
    expect(r.sizes).toEqual([0.7, 1])
  })

  it('can ignore shipping', () => {
    const r = rankOffers(offers, q, { ...DEFAULT_RANK_OPTIONS, includeShipping: false })
    expect(r.exact[0].storeId).toBe('drinkas')
    expect(r.exact[0].shelfPerL).toBeCloseTo(23.99)
    expect(r.bestValue?.storeId).toBe('drinkas')
  })

  it('filters by channel and size', () => {
    expect(rankOffers(offers, q, { ...DEFAULT_RANK_OPTIONS, channel: 'offline' }).exact.map((o) => o.storeId)).toEqual(['maxima'])
    expect(rankOffers(offers, q, { ...DEFAULT_RANK_OPTIONS, sizeL: 0.7 }).exact.map((o) => o.storeId)).toEqual(['maxima'])
  })

  it('computes discount, free-shipping gap and min-order flags', () => {
    const r = rankOffers(
      [...offers, offer({ storeId: 'iki', sourceId: 'pricelio', title: 'Campari 1L', price: 25 })],
      q,
      DEFAULT_RANK_OPTIONS,
    )
    const maxima = r.exact.find((o) => o.storeId === 'maxima')!
    expect(maxima.discountPct).toBe(20)
    const gerimas = r.exact.find((o) => o.storeId === 'gerimas')!
    expect(gerimas.toFreeShipping).toBe(55.01)
    expect(r.exact.find((o) => o.storeId === 'iki')!.belowMinOrder).toBe(29.99)
  })

  it('prefers full-size bottles for lowest total unless only minis exist', () => {
    const mini = offer({ storeId: 'gerimas', title: 'Campari 0.05l', price: 3, volumeL: 0.05 })
    expect(rankOffers([...offers, mini], q, DEFAULT_RANK_OPTIONS).lowestTotal?.storeId).toBe('maxima')
    expect(rankOffers([mini], q, DEFAULT_RANK_OPTIONS).lowestTotal?.title).toBe('Campari 0.05l')
  })

  it('estimates unknown delivery fees instead of treating them as free', () => {
    const r = rankOffers([offer({ storeId: 'balticxl', price: 20 })], q, { ...DEFAULT_RANK_OPTIONS, city: null })
    expect(r.exact[0].shippingEstimated).toBe(true)
    expect(r.exact[0].effectiveTotal).toBeCloseTo(24.99)
  })

  describe('pickup', () => {
    const drinkas = offer({ storeId: 'drinkas', price: 23.99 })
    const baltic = offer({ storeId: 'balticxl', price: 21.99 })
    const rimi = offer({ storeId: 'rimi', price: 25 })

    it('uses free pickup in my city instead of courier delivery', () => {
      const r = rankOffers([drinkas, baltic, rimi], q, DEFAULT_RANK_OPTIONS)
      const b = r.exact.find((o) => o.storeId === 'balticxl')!
      expect(b.fulfilment).toBe('pickup')
      expect(b.effectiveTotal).toBe(21.99)
      expect(b.pickupHere?.address).toMatch(/Pelesos/)
      expect(b.belowMinOrder).toBe(50)
      expect(b.toFreeShipping).toBeNull()
      const rm = r.exact.find((o) => o.storeId === 'rimi')!
      expect(rm.fulfilment).toBe('pickup')
      expect(rm.belowMinOrder).toBeNull() // pickup minimum is 19.99, not the 29.99 delivery minimum
      expect(r.bestValue?.storeId).toBe('balticxl')
    })

    it('does not count pickup in another city, but reports where it is', () => {
      const d = rankOffers([drinkas], q, DEFAULT_RANK_OPTIONS).exact[0]
      expect(d.fulfilment).toBe('delivery')
      expect(d.shipping).toBe(4.99)
      expect(d.pickupElsewhere).toEqual(['Kaunas'])
      const inKaunas = rankOffers([drinkas], q, { ...DEFAULT_RANK_OPTIONS, city: 'kaunas' }).exact[0]
      expect(inKaunas.fulfilment).toBe('pickup')
      expect(inKaunas.effectiveTotal).toBe(23.99)
    })

    it('can be switched off', () => {
      const b = rankOffers([baltic], q, { ...DEFAULT_RANK_OPTIONS, allowPickup: false }).exact[0]
      expect(b.fulfilment).toBe('delivery')
      expect(b.pickupHere?.city).toBe('Vilnius')
      expect(b.effectiveTotal).toBeCloseTo(26.98)
    })
  })

  it('gives every offer a unique key', () => {
    const same = { storeId: 'iki', sourceId: 'pricelio', url: 'https://x/search', volumeL: 0.5 }
    const r = rankOffers(
      [offer({ ...same, title: 'Campari A 0.5l', price: 10 }), offer({ ...same, title: 'Campari A 0.5l', price: 10, channel: 'offline' })],
      q,
      DEFAULT_RANK_OPTIONS,
    )
    expect(new Set(r.exact.map((o) => o.key)).size).toBe(2)
  })

  it('dedupes identical offers reported by two sources', () => {
    const dupes = [offer({}), offer({ sourceId: 'pricelio' })]
    expect(rankOffers(dupes, q, DEFAULT_RANK_OPTIONS).exact).toHaveLength(1)
  })
})

describe('priceHeat', () => {
  it('maps values into 0..1 and to colors', () => {
    expect(priceHeat(10, { min: 10, max: 20 })).toBe(0)
    expect(priceHeat(20, { min: 10, max: 20 })).toBe(1)
    expect(priceHeat(null, { min: 10, max: 20 })).toBeNull()
    expect(heatColor(0)).toBe('hsl(140 70% 38%)')
  })
})
