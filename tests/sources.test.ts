import { readFileSync } from 'node:fs'
import path from 'node:path'
import { parseAmberdrinks } from '@/lib/sources/amberdrinks'
import { parseBalticXl } from '@/lib/sources/balticxl'
import { parseDrinkas } from '@/lib/sources/drinkas'
import { parseGerimas } from '@/lib/sources/gerimas'
import { parsePricelio } from '@/lib/sources/pricelio'
import { parsePrike } from '@/lib/sources/prike'
import { parseRimi } from '@/lib/sources/rimi'
import {
  isSameSmartAkcijaOffer,
  mapSmartAkcijaOffer,
  matchesSmartAkcijaProduct,
  parseSmartAkcijaProduct,
  parseSmartAkcijaSearchResults,
} from '@/lib/sources/smartakcija'
import { absoluteUrl } from '@/lib/sources/http'
import { parseWoo } from '@/lib/sources/woocommerce'

const fixture = (name: string) => readFileSync(path.join(__dirname, 'fixtures', name), 'utf8')
const json = (name: string) => JSON.parse(fixture(name))

describe('source parsers (saved fixtures)', () => {
  it('woocommerce (anereta)', () => {
    const offers = parseWoo(json('anereta.json'), 'anereta')
    const bitter = offers.find((o) => o.title === 'Likeris Campari Bitter 1L')
    expect(bitter).toMatchObject({ price: 29.9, volumeL: 1, inStock: true, channel: 'online', storeName: 'Anereta' })
    expect(bitter?.url).toContain('anereta.lt/produktas/')
  })

  it('woocommerce (bottlery)', () => {
    expect(parseWoo(json('bottlery.json'), 'bottlery')[0]).toMatchObject({ title: 'CAMPARI', price: 29.99, volumeL: 1 })
  })

  it('woocommerce (winemaker)', () => {
    const offers = parseWoo(json('winemaker.json'), 'winemaker')
    expect(offers.find((o) => o.title.includes('Chianti'))).toMatchObject({
      price: 24.95,
      volumeL: 0.75,
      inStock: true,
      storeName: 'Wine Maker',
    })
    expect(offers.find((o) => o.title.includes('Chianti'))?.url).toBe('https://winemaker.lt/tenuta-di-nozzole-chianti-classico-docg-075l/')
  })

  it('woocommerce (prike) reads size/abv from attributes when the title has neither, and decodes entities', () => {
    const offers = parsePrike(json('prike.json'))
    expect(offers.find((o) => o.title.startsWith('Maori Bay'))).toMatchObject({ price: 9.99, volumeL: 0.75, abv: 12.5 })
    expect(offers.find((o) => o.title === 'B&G White 0% alcohol free wine')).toMatchObject({
      price: 6.99,
      regularPrice: 8.99,
      volumeL: 0.75,
      abv: 0,
    })
  })

  it('woocommerce (prike) prefers a title-stated size over the Size attribute, and skips non-bottle measurements', () => {
    const offers = parsePrike(json('prike.json'))
    expect(offers.find((o) => o.title.includes('FRENCH BLOOM'))).toMatchObject({ volumeL: 0.375, inStock: false })
    expect(offers.find((o) => o.title.includes('carafe'))).toMatchObject({ volumeL: null })
  })

  it('shopify suggest (gerimas)', () => {
    const offers = parseGerimas(json('gerimas-suggest.json'))
    expect(offers[0]).toMatchObject({ title: 'CAMPARI Bitter 1L (25%)', price: 24.99, volumeL: 1, abv: 25 })
    expect(offers[0].url).toBe('https://gerimas.lt/products/campari-bitter-1l-26')
    expect(offers[0].urlKind).toBe('product')
  })

  it('rimi html', () => {
    const offers = parseRimi(fixture('rimi.html'))
    expect(offers.map((o) => [o.price, o.volumeL])).toEqual([
      [30.69, 1],
      [25.79, 0.7],
    ])
    expect(offers[0].url).toMatch(/^https:\/\/www\.rimi\.lt\/e-parduotuve\/lt\/produktai\/.+\/p\/102195$/)
    expect(offers[0].imageUrl).toContain('cloudinary')
  })

  it('drinkas html', () => {
    const offers = parseDrinkas(fixture('drinkas.html'))
    expect(offers.length).toBeGreaterThan(3)
    expect(offers.find((o) => o.title === 'Campari Bitter 25% Vol. 1l')).toMatchObject({
      price: 23.99,
      volumeL: 1,
      inStock: true,
      url: 'https://drinkas.lt/lt/campari-bitter-25-vol-1l',
      shelfPriceEstimateEligible: false,
    })
  })

  it('baltic xl html', () => {
    const offers = parseBalticXl(fixture('balticxl.html'))
    const matchingOffers = offers.filter((o) => o.title === 'Aperityvas-Campari Bitter 25% 1L')
    expect(matchingOffers).toHaveLength(1)
    expect(offers.every((offer) => offer.channel === 'online')).toBe(true)
    expect(matchingOffers[0]).toMatchObject({
      price: 30.49,
      volumeL: 1,
      inStock: true,
      channel: 'online',
      url: 'https://www.balticxl.lt/aperityvas-campari-bitter-25-1l',
    })
  })

  it('amberdrinks html', () => {
    const offers = parseAmberdrinks(fixture('amberdrinks.html'))
    expect(offers.length).toBeGreaterThan(5)
    expect(offers.find((o) => o.title === 'Rooster Rojo Blanco')).toMatchObject({
      price: 3.09,
      volumeL: 0.05,
      abv: 38,
      inStock: true,
      channel: 'offline',
      url: 'https://www.amberdrinks.lt/tequila-rooster-rojo-blanco-0-8',
    })
    expect(offers.find((o) => o.title === 'Rooster Rojo Ahumado')).toMatchObject({ price: 33.99, volumeL: 0.7, abv: 40 })
  })

  it('pricelio skips online Rimi rows covered by its adapter and maps chain shelf prices', () => {
    const offers = parsePricelio(json('pricelio.json'), 'campari')
    expect(offers.map((o) => o.storeId)).toEqual(['iki', 'maxima'])
    expect(offers[1]).toMatchObject({ price: 19.99, regularPrice: 24.95, volumeL: 0.7, storeName: 'Maxima / Barbora' })
    expect(offers[1].url).toBe('https://barbora.lt/paieska?q=campari')
    expect(offers[1].urlKind).toBe('search')
  })

  it('keeps offline Rimi prices alongside the dedicated online adapter', () => {
    const offers = parsePricelio(
      [
        {
          name: 'Campari Bitter 700 ml',
          image_url: null,
          pack_size_value: 700,
          pack_size_unit: 'ml',
          best_price: 19.99,
          best_source: 'FLYER',
          store_chain: 'Rimi',
          old_price: null,
          actual_price: null,
          updated_at: null,
        },
        {
          name: 'Campari Bitter 700 ml',
          image_url: null,
          pack_size_value: 700,
          pack_size_unit: 'ml',
          best_price: 20.99,
          best_source: 'ONLINE',
          store_chain: 'Rimi',
          old_price: null,
          actual_price: null,
          updated_at: null,
        },
      ],
      'campari',
    )
    expect(offers).toHaveLength(1)
    expect(offers[0]).toMatchObject({ storeId: 'rimi', channel: 'offline', price: 19.99 })
  })

  it('pricelio json maps the Promo Cash&Carry chain to the epromo store', () => {
    const offers = parsePricelio(
      [
        {
          name: 'Alus CORONA Cero 330 ml',
          image_url: null,
          pack_size_value: 330,
          pack_size_unit: 'ml',
          best_price: 1.19,
          best_source: 'FLYER',
          store_chain: 'Promo Cash&Carry',
          old_price: 1.59,
          actual_price: null,
          updated_at: null,
        },
      ],
      'corona',
    )
    expect(offers[0]).toMatchObject({ storeId: 'epromo', storeName: 'Promo Cash&Carry', channel: 'offline', volumeL: 0.33 })
  })

  it('SmartAkcija search validates query names and requested bottle volume', () => {
    const results = parseSmartAkcijaSearchResults(fixture('smartakcija-search.html'), 'Aperol 700 ml')
    expect(results.map((result) => result.url)).toEqual(['https://smartakcija.lt/product/aperol-700'])
    expect(parseSmartAkcijaSearchResults(fixture('smartakcija-search.html'), 'Coca-Cola 2 l')).toEqual([])
    expect(matchesSmartAkcijaProduct('Coca-Cola Zero 2 l', 'Gazuotas gėrimas COCA-COLA ZERO, 2 l')).toBe(true)
    expect(matchesSmartAkcijaProduct('Coca-Cola 2 l', 'Gazuotas gėrimas COCA-COLA ZERO, 2 l')).toBe(false)
    expect(matchesSmartAkcijaProduct('Hendrick’s Gin 700 ml', 'Hendrick’s Gin Neptunia 700 ml')).toBe(false)
  })

  it('SmartAkcija product parser retains provenance and retailer offers but trusts only fresh, valid observations', () => {
    const now = new Date('2026-12-18T12:00:00.000Z')
    const offers = parseSmartAkcijaProduct(
      fixture('smartakcija-product.html'),
      'https://smartakcija.lt/product/aperityvas-aperol-11-0-7-l',
      now,
    )
    const vynoteka = offers.find((offer) => offer.storeId === 'vynoteka')
    const promo = offers.find((offer) => offer.storeId === 'epromo')
    const gruste = offers.find((offer) => offer.storeId === 'gruste')
    const wolt = offers.find((offer) => offer.storeId === 'wolt')
    const rimi = offers.find((offer) => offer.storeId === 'rimi')

    expect(vynoteka).toMatchObject({
      title: 'Aperityvas APEROL, 11%, 0,7 l',
      price: 15.99,
      volumeL: 0.7,
      ean: '8002230000302',
      channel: 'online',
      observedAt: '2026-12-18T03:00:00.000Z',
      provenanceUrl: 'https://smartakcija.lt/product/aperityvas-aperol-11-0-7-l',
      trusted: true,
    })
    expect(promo).toMatchObject({ promotional: true, validUntil: '2026-12-20T23:59:59.999Z', trusted: true })
    expect(gruste).toMatchObject({ channel: 'unknown', trusted: false })
    expect(gruste?.rejectionReasons).toEqual(expect.arrayContaining(['undated', 'promotion-validity-unknown']))
    expect(wolt?.rejectionReasons).toContain('excluded-retailer')
    expect(rimi?.rejectionReasons).toContain('stale')
  })

  it('SmartAkcija deduplication keeps distinct variants, sizes and channels separate', () => {
    const vynoteka = parseSmartAkcijaProduct(
      fixture('smartakcija-product.html'),
      'https://smartakcija.lt/product/aperityvas-aperol-11-0-7-l',
      new Date('2026-12-18T12:00:00.000Z'),
    ).find((offer) => offer.storeId === 'vynoteka')!
    const existing = {
      storeId: 'vynoteka',
      storeName: 'Vynoteka',
      sourceId: 'another-source',
      title: vynoteka.title,
      url: 'https://vynoteka.lt/aperol',
      urlKind: 'product' as const,
      imageUrl: null,
      price: 15.99,
      regularPrice: null,
      volumeL: 0.7,
      packCount: 1,
      abv: 11,
      inStock: true,
      channel: 'online' as const,
      updatedAt: null,
    }

    expect(isSameSmartAkcijaOffer(vynoteka, existing)).toBe(true)
    expect(isSameSmartAkcijaOffer({ ...vynoteka, title: 'APEROL SPRITZ 9%, 0,7 l' }, existing)).toBe(false)
    expect(isSameSmartAkcijaOffer({ ...vynoteka, channel: 'unknown' }, existing)).toBe(false)
    expect(isSameSmartAkcijaOffer({ ...vynoteka, volumeL: 1 }, existing)).toBe(false)
  })

  it('maps trusted SmartAkcija offers to Vynoteka and in-store Promo while preserving source details', () => {
    const offers = parseSmartAkcijaProduct(
      fixture('smartakcija-product.html'),
      'https://smartakcija.lt/product/aperityvas-aperol-11-0-7-l',
      new Date('2026-12-18T12:00:00.000Z'),
    )
    const vynoteka = mapSmartAkcijaOffer(offers.find((offer) => offer.storeId === 'vynoteka')!)!
    const promo = mapSmartAkcijaOffer(offers.find((offer) => offer.storeId === 'epromo')!)!
    const gruste = offers.find((offer) => offer.storeId === 'gruste')!

    expect(vynoteka).toMatchObject({
      sourceId: 'smartakcija',
      storeId: 'vynoteka',
      channel: 'online',
      price: 15.99,
      ean: '8002230000302',
      updatedAt: '2026-12-18T03:00:00.000Z',
      provenanceUrl: 'https://smartakcija.lt/product/aperityvas-aperol-11-0-7-l',
      url: expect.stringContaining('vynoteka.lt'),
    })
    expect(promo).toMatchObject({
      storeId: 'epromo',
      channel: 'offline',
      originalChannel: 'online',
      shelfPriceEstimate: true,
      promotional: true,
      validUntil: '2026-12-20T23:59:59.999Z',
    })
    expect(mapSmartAkcijaOffer(gruste)).toBeNull()
  })
})

describe('absoluteUrl', () => {
  it('keeps product ids but strips search/tracking params', () => {
    expect(absoluteUrl('https://drinkas.lt/index.php?route=product/product&product_id=22412&search=lillet', 'https://drinkas.lt')).toBe(
      'https://drinkas.lt/index.php?route=product%2Fproduct&product_id=22412',
    )
    expect(absoluteUrl('/products/campari?_pos=1&_sid=abc&_ss=r', 'https://gerimas.lt')).toBe('https://gerimas.lt/products/campari')
  })
})
