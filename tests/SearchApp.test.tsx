import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SearchApp from '@/components/SearchApp'
import Settings from '@/components/Settings'
import { dismiss, DISMISSED_KEY } from '@/lib/dismissed'
import { hideKeyword, HIDDEN_KEYWORDS_KEY } from '@/lib/hiddenKeywords'
import { BASKET_KEY } from '@/lib/basketList'
import { HISTORY_KEY, recordSearch, togglePin } from '@/lib/history'
import type { Offer } from '@/lib/types'
import { useSearchStream, type SourceState } from '@/lib/useSearchStream'

const search = vi.hoisted(() => ({ query: 'Campari' }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams({ q: search.query }),
}))
vi.mock('@/lib/useSearchStream', () => ({ useSearchStream: vi.fn() }))

const bottle: Offer = {
  storeId: 'drinkas',
  storeName: 'Drinkas',
  sourceId: 'drinkas',
  title: 'Campari Bitter 1L',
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
}
const spritz: Offer = { ...bottle, title: 'Campari Spritz 0.175L', volumeL: 0.175, price: 3 }

function stream(offers: Offer[], sources: SourceState[] = []) {
  vi.mocked(useSearchStream).mockReturnValue({
    query: search.query,
    sources,
    offers: offers.map((offer) =>
      offer.shelfPriceEstimateEligible === undefined && offer.sourceId !== 'smartakcija'
        ? { ...offer, shelfPriceEstimateEligible: false }
        : offer,
    ),
    done: true,
    error: null,
  })
}

function seedHidden(query = 'Campari') {
  window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(
    dismiss([], query, spritz.storeId, spritz.storeName, spritz.title),
  ))
  window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(hideKeyword([], query, 'Soda')))
}

function renderSearch() {
  const result = render(<><Settings /><SearchApp /></>)
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: BASKET_KEY })))
  return result
}

beforeEach(() => {
  window.localStorage.clear()
  search.query = 'Campari'
  stream([bottle, spritz])
})

afterEach(cleanup)

describe('Adding search results to the basket', () => {
  it('labels PROMO shelf-price estimates and retains SmartAkcija provenance', () => {
    const observedAt = '2026-12-18T03:00:00.000Z'
    stream([
      {
        ...bottle,
        storeId: 'vynoteka',
        storeName: 'Vynoteka',
        sourceId: 'smartakcija',
        url: 'https://vynoteka.lt/aperol',
        channel: 'online',
        updatedAt: observedAt,
        provenanceUrl: 'https://smartakcija.lt/product/aperol-700',
      },
      {
        ...bottle,
        storeId: 'epromo',
        storeName: 'Promo Cash&Carry',
        sourceId: 'smartakcija',
        channel: 'offline',
        originalChannel: 'online',
        shelfPriceEstimate: true,
        updatedAt: observedAt,
        provenanceUrl: 'https://smartakcija.lt/product/aperol-700',
      },
    ])
    renderSearch()

    expect(screen.getAllByText('shelf-price estimate')).toHaveLength(2)
    const provenanceLinks = screen.getAllByRole('link', { name: 'SmartAkcija observation' })
    expect(provenanceLinks).toHaveLength(2)
    expect(provenanceLinks[0].getAttribute('href')).toBe('https://smartakcija.lt/product/aperol-700')
    expect(screen.getAllByText(/observed/)).toHaveLength(2)
  })

  it.each([
    ['vynoteka', 'Vynoteka', 'smartakcija'],
    ['rimi', 'Rimi', 'rimi'],
    ['balticxl', 'Baltic XL', 'balticxl'],
  ])('combines a %s catalogue offer and its shelf estimate into one card', (storeId, storeName, sourceId) => {
    stream([{ ...bottle, storeId, storeName, sourceId, shelfPriceEstimateEligible: true }])
    renderSearch()

    expect(screen.getAllByRole('article')).toHaveLength(1)
    const card = screen.getByRole('article')
    expect(within(card).getByText('shelf-price estimate')).toBeTruthy()
    expect(within(card).getByText(/in store/)).toBeTruthy()
    expect(within(card).getAllByText(/pickup|delivery/).length).toBeGreaterThan(0)
    expect(screen.getByText('1 offers')).toBeTruthy()
  })

  it('retains distinct shelf and online prices as separate cards', () => {
    stream([
      { ...bottle, storeId: 'rimi', storeName: 'Rimi', sourceId: 'rimi', shelfPriceEstimateEligible: true },
      { ...bottle, storeId: 'rimi', storeName: 'Rimi', sourceId: 'pricelio', channel: 'offline', price: 18 },
    ])
    renderSearch()

    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.queryByText('shelf-price estimate')).toBeNull()
  })

  it('combines equally priced shelf and online observations from different sources without losing their links', () => {
    stream([
      { ...bottle, storeId: 'rimi', storeName: 'Rimi', sourceId: 'rimi', url: 'https://rimi.lt/product', shelfPriceEstimateEligible: true },
      { ...bottle, storeId: 'rimi', storeName: 'Rimi', sourceId: 'pricelio', channel: 'offline', url: 'https://pricelio.app/product' },
    ])
    renderSearch()

    expect(screen.getAllByRole('article')).toHaveLength(1)
    const card = screen.getByRole('article')
    expect(within(card).getByText(/in store/)).toBeTruthy()
    expect(within(card).getAllByText(/pickup|delivery/).length).toBeGreaterThan(0)
    expect(within(card).getByRole('link', { name: 'Online offer' }).getAttribute('href')).toBe('https://rimi.lt/product')
    expect(within(card).getByText(/in-store source: pricelio · online source: rimi/)).toBeTruthy()
    expect(screen.queryByText('shelf-price estimate')).toBeNull()
  })

  it('does not combine different products with the same retailer and price', () => {
    stream([
      { ...bottle, storeId: 'rimi', sourceId: 'rimi', title: 'Campari Orange 1L', shelfPriceEstimateEligible: true },
      { ...bottle, storeId: 'rimi', sourceId: 'pricelio', title: 'Campari Lemon 1L', channel: 'offline' },
    ])
    renderSearch()
    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.getByText('shelf-price estimate')).toBeTruthy()
  })

  it('does not combine equal-price listings with different known EANs', () => {
    stream([
      { ...bottle, storeId: 'rimi', sourceId: 'rimi', ean: '111', shelfPriceEstimateEligible: true },
      { ...bottle, storeId: 'rimi', sourceId: 'pricelio', ean: '222', channel: 'offline' },
    ])
    renderSearch()
    expect(screen.getAllByRole('article')).toHaveLength(2)
    expect(screen.getByText('shelf-price estimate')).toBeTruthy()
  })

  it('orders all displayed channels by price per litre', () => {
    stream([
      { ...bottle, storeId: 'vynoteka', storeName: 'Vynoteka', sourceId: 'smartakcija', price: 21.99 },
      { ...bottle, storeId: 'epromo', storeName: 'Promo Cash&Carry', sourceId: 'smartakcija', channel: 'offline', volumeL: 0.7, price: 20.99 },
    ])
    renderSearch()
    const cards = screen.getAllByRole('article')
    expect(cards).toHaveLength(2)
    expect(within(cards[0]).getByText('Vynoteka')).toBeTruthy()
    expect(within(cards[1]).getByText('Promo Cash&Carry')).toBeTruthy()
  })

  it('labels catalogue prices used as shelf-price estimates', () => {
    stream([{
      ...bottle,
      storeId: 'rimi',
      storeName: 'Rimi',
      sourceId: 'rimi',
      shelfPriceEstimateEligible: true,
    }])
    renderSearch()

    expect(screen.getByText('shelf-price estimate')).toBeTruthy()
  })

  it('adds the search query unrestricted so the basket can compare stores and sizes', async () => {
    renderSearch()

    const addButton = screen.getByRole('button', { name: 'Add “Campari” to basket' })
    expect(addButton.textContent).toBe('Add to basket')
    expect(screen.queryByText('Compare matching products across stores')).toBeNull()
    expect(screen.getAllByRole('button', { name: /^Add Campari/ })).toHaveLength(2)
    const exactAddButton = screen.getByRole('button', { name: 'Add Campari Bitter 1L from Drinkas to basket' })
    expect(exactAddButton.querySelector('svg')).toBeTruthy()
    await userEvent.click(addButton)

    const items = JSON.parse(window.localStorage.getItem(BASKET_KEY)!)
    expect(items).toHaveLength(1)
    expect(items[0].query).toBe('Campari')
    expect(items[0]).not.toHaveProperty('volumeL')
    expect(items[0]).not.toHaveProperty('storeId')
    expect(screen.getByRole('status').textContent).toContain('Added Campari to basket · any store · any size')
    expect(screen.getByRole('status').textContent).not.toContain('size.')
    expect(screen.getByRole('link', { name: 'View basket' }).getAttribute('href')).toBe('/basket')
  })

  it('adds a flexible item with the result size and retailer preselected', async () => {
    renderSearch()

    const addExact = screen.getByRole('button', { name: 'Add Campari Bitter 1L from Drinkas to basket' })
    await userEvent.click(addExact)

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      { id: expect.any(String), query: 'Campari', storeId: 'drinkas', volumeL: 1 },
    ])
    expect(screen.getByRole('status').textContent).toContain('Added Campari to basket · Drinkas only · 1 L')

    await userEvent.click(addExact)
    expect(screen.getByRole('status').textContent).toContain('Campari is already in basket · Drinkas only · 1 L')
    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toHaveLength(1)
  })

  it('adds the single selected size without restricting the store', async () => {
    renderSearch()
    await userEvent.click(within(screen.getByRole('group', { name: 'Size' })).getByRole('button', { name: '1 L' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add “Campari” to basket' }))

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      { id: expect.any(String), query: 'Campari', volumeL: 1 },
    ])
    expect(screen.getByRole('status').textContent).toContain('Added Campari to basket · any store · 1 L')

    await userEvent.click(screen.getByRole('button', { name: 'Add “Campari” to basket' }))
    expect(screen.getByRole('status').textContent).toContain('Campari is already in basket · any store · 1 L')
  })

  it('adds any size after returning to Any size', async () => {
    renderSearch()
    const sizes = within(screen.getByRole('group', { name: 'Size' }))
    await userEvent.click(sizes.getByRole('button', { name: '1 L' }))
    await userEvent.click(sizes.getByRole('button', { name: 'Any size' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add “Campari” to basket' }))

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      { id: expect.any(String), query: 'Campari' },
    ])
    expect(screen.getByRole('status').textContent).toContain('Added Campari to basket · any store · any size')
  })

  it('keeps multiple selected sizes at any store and reports repeated additions', async () => {
    stream([bottle, spritz, { ...bottle, volumeL: 0.7, title: 'Campari 700ml' }])
    renderSearch()
    const sizes = within(screen.getByRole('group', { name: 'Size' }))
    await userEvent.click(sizes.getByRole('button', { name: '1 L' }))
    await userEvent.click(sizes.getByRole('button', { name: '700 ml' }))
    const add = screen.getByRole('button', { name: 'Add “Campari” to basket' })
    await userEvent.click(add)

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      { id: expect.any(String), query: 'Campari', volumeLs: [0.7, 1] },
    ])
    expect(screen.getByRole('status').textContent).toContain('Added Campari to basket · any store · 700 ml / 1 L')
    await userEvent.click(add)
    expect(screen.getByRole('status').textContent).toContain('Campari is already in basket · any store · 700 ml / 1 L')

    await userEvent.click(screen.getByRole('button', { name: 'Add Campari Bitter 1L from Drinkas to basket' }))
    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      {
        id: expect.any(String),
        query: 'Campari',
        storeId: 'drinkas',
        volumeL: 1,
      },
    ])
    expect(screen.getByRole('status').textContent).toContain('Updated Campari in basket · Drinkas only · 1 L')

    await userEvent.click(add)
    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)[0]).toMatchObject({ volumeLs: [0.7, 1] })
    expect(screen.getByRole('status').textContent).toContain('Updated Campari in basket · any store · 700 ml / 1 L')
  })

  it('updates a retailer-locked item to the selected size at any store, keeping quantity', async () => {
    window.localStorage.setItem(BASKET_KEY, JSON.stringify([
      { id: 'existing', query: 'Campari', storeId: 'drinkas', volumeL: 0.7, quantity: 2 },
    ]))
    renderSearch()
    await userEvent.click(within(screen.getByRole('group', { name: 'Size' })).getByRole('button', { name: '1 L' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add “Campari” to basket' }))

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      { id: 'existing', query: 'Campari', volumeL: 1, quantity: 2 },
    ])
    expect(screen.getByRole('status').textContent).toContain('Updated Campari in basket · any store · 1 L')
  })

  it('reports an unchanged unrestricted item consistently', async () => {
    window.localStorage.setItem(BASKET_KEY, JSON.stringify([{ id: 'existing', query: 'Campari' }]))
    renderSearch()

    await userEvent.click(screen.getByRole('button', { name: 'Add “Campari” to basket' }))

    expect(screen.getByRole('status').textContent).toContain('Campari is already in basket · any store · any size')
    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([{ id: 'existing', query: 'Campari' }])
  })

  it('clears existing store and size constraints when adding the query unrestricted', async () => {
    window.localStorage.setItem(BASKET_KEY, JSON.stringify([
      { id: 'existing', query: 'Campari', storeId: 'drinkas', volumeL: 1, quantity: 2 },
    ]))
    renderSearch()

    await userEvent.click(screen.getByRole('button', { name: 'Add “Campari” to basket' }))

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      { id: 'existing', query: 'Campari', quantity: 2 },
    ])
    expect(screen.getByRole('status').textContent).toContain('Updated Campari in basket · any store · any size')
  })

  it('migrates saved exact selections to editable preferences', async () => {
    window.localStorage.setItem(BASKET_KEY, JSON.stringify([
      {
        id: 'existing',
        query: 'Campari',
        selection: {
          mode: 'exact',
          identity: { title: 'Campari Bitter 700ml', volumeL: 0.7, packCount: 1, abv: 25 },
          origin: { storeId: 'drinkas', sourceId: 'drinkas' },
        },
        quantity: 2,
      },
    ]))
    renderSearch()

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      { id: 'existing', query: 'Campari', storeId: 'drinkas', volumeL: 0.7, quantity: 2 },
    ])
  })

  it('replaces existing constraints when adding from a different result', async () => {
    window.localStorage.setItem(BASKET_KEY, JSON.stringify([
      { id: 'existing', query: 'Campari', storeId: 'gerimas', volumeL: 0.7, quantity: 2 },
    ]))
    renderSearch()

    await userEvent.click(screen.getByRole('button', { name: 'Add Campari Bitter 1L from Drinkas to basket' }))

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      {
        id: 'existing',
        query: 'Campari',
        storeId: 'drinkas',
        volumeL: 1,
        quantity: 2,
      },
    ])
    expect(screen.getByRole('status').textContent).toContain('Updated Campari in basket · Drinkas only · 1 L')
  })

  it('preselects the retailer but leaves size unrestricted when the result volume is unknown', async () => {
    stream([{ ...bottle, title: 'Campari Bitter', volumeL: null }])
    renderSearch()

    await userEvent.click(screen.getByRole('button', { name: 'Add Campari Bitter from Drinkas to basket' }))

    expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual([
      { id: expect.any(String), query: 'Campari', storeId: 'drinkas' },
    ])
    expect(screen.getByRole('status').textContent).toContain('Added Campari to basket · Drinkas only · any size')
  })
})

describe('Product identity', () => {
  it('shows known product attributes and wraps complete titles without inventing missing details', () => {
    const original = {
      ...bottle,
      title: 'Campari Original Bitter Aperitivo 1L',
      volumeL: 1,
      packCount: 1,
      abv: 25,
    }
    const flavoured = {
      ...bottle,
      title: 'Campari Orange Spritz 4 × 250 ml',
      volumeL: 0.25,
      packCount: 4,
      abv: 12.5,
    }
    const longTitle = 'Campari Very Long Product Name with a Detailed Flavour Description That Must Remain Fully Readable'
    const missingAttributes = {
      ...bottle,
      title: longTitle,
      volumeL: null,
      packCount: 4,
      abv: null,
    }
    stream([original, flavoured, missingAttributes])
    const { container } = renderSearch()

    const cards = [...container.querySelectorAll('article')]
    const originalCard = cards.find((card) => card.textContent?.includes(original.title))
    const flavouredCard = cards.find((card) => card.textContent?.includes(flavoured.title))
    const missingAttributesCard = cards.find((card) => card.textContent?.includes(longTitle))
    const originalTitle = originalCard?.querySelector('div.break-words.text-sm.font-medium.text-gray-900')
    const originalHeader = originalCard?.querySelector('.flex.items-center.justify-between')
    const originalAddButton = originalCard?.querySelector('button[aria-label^="Add Campari Original Bitter"]')
    expect(originalCard?.textContent).toContain('/1 L · 25% ABV')
    expect(originalCard?.querySelector('.sr-only')?.textContent).toBe(' ABV')
    expect(flavouredCard?.textContent).toContain('/4×250 ml · 12.5% ABV')
    expect(originalHeader?.contains(originalAddButton ?? null)).toBe(true)
    expect(originalHeader?.contains(originalTitle ?? null)).toBe(false)
    expect(originalCard?.querySelector('.line-clamp-2')).toBeNull()
    expect(missingAttributesCard?.textContent).toContain('4-pack')
    expect(missingAttributesCard?.textContent).not.toContain('ABV')
    expect(missingAttributesCard?.textContent).not.toContain('×')
    expect(missingAttributesCard?.querySelector('.line-clamp-2')).toBeNull()
  })
})

describe('Hidden results', () => {
  it('hides and undoes both titles of a combined offer', async () => {
    stream([
      { ...bottle, storeId: 'rimi', storeName: 'Rimi', sourceId: 'rimi', title: 'Campari Online 1L', ean: '123', shelfPriceEstimateEligible: true },
      { ...bottle, storeId: 'rimi', storeName: 'Rimi', sourceId: 'pricelio', title: 'Campari Shelf 1L', ean: '123', channel: 'offline' },
    ])
    renderSearch()
    expect(screen.getAllByRole('article')).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Hide this result' }))
    expect(screen.queryByRole('article')).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(DISMISSED_KEY)!)).toHaveLength(2)

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getAllByRole('article')).toHaveLength(1)
    expect(JSON.parse(window.localStorage.getItem(DISMISSED_KEY)!)).toEqual([])
  })

  it('previews the actual hide count with normalized substring matching and updates after hiding', async () => {
    stream([
      { ...bottle, title: 'Campari Rosé', price: 20 },
      { ...bottle, title: 'Campari ROSEMARY', price: 21 },
      { ...bottle, title: 'Campari Bitter', price: 22 },
    ])
    renderSearch()

    const word = screen.getByRole('button', { name: 'Rosé' })
    expect(word.title).toBe('Hide 2 results containing "Rosé" in this search')
    expect(screen.getAllByRole('button', { name: 'Campari' })[0].title)
      .toBe('Hide 3 results containing "Campari" in this search')
    await userEvent.click(word)

    expect(screen.getByRole('button', { name: 'Campari' }).title)
      .toBe('Hide 1 result containing "Campari" in this search')
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(1)
  })

  it('counts only matched, deduplicated, non-hidden results within the selected sizes', async () => {
    seedHidden()
    stream([
      bottle,
      { ...bottle, sourceId: 'pricelio' },
      spritz,
      { ...bottle, title: 'Campari Soda', price: 21 },
      { ...bottle, title: 'Other Bitter', price: 22 },
      { ...bottle, title: 'Campari Bitter 0.7L', volumeL: 0.7, price: 15 },
    ])
    renderSearch()

    expect(screen.getAllByRole('button', { name: 'Campari' })[0].title)
      .toBe('Hide 2 results containing "Campari" in this search')
    await userEvent.click(within(screen.getByRole('group', { name: 'Size' })).getByRole('button', { name: '1 L' }))
    expect(screen.getByRole('button', { name: 'Campari' }).title)
      .toBe('Hide 1 result containing "Campari" in this search')
  })

  it('includes results beyond the initial page and updates as more offers arrive', () => {
    const offers = Array.from({ length: 17 }, (_, i) => ({
      ...bottle, title: `Campari Bitter ${i}`, price: 20 + i,
    }))
    stream(offers)
    const { rerender } = renderSearch()

    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(15)
    expect(screen.getAllByRole('button', { name: 'Campari' })[0].title)
      .toBe('Hide 17 results containing "Campari" in this search')
    stream([...offers, { ...bottle, title: 'Campari New', price: 50 }])
    rerender(<SearchApp />)
    expect(screen.getAllByRole('button', { name: 'Campari' })[0].title)
      .toBe('Hide 18 results containing "Campari" in this search')
  })

  it('always shows saved exclusions under one heading while minis remain in the main list', () => {
    seedHidden()
    stream([bottle, spritz, { ...spritz, title: 'Campari Mini 0.05L', volumeL: 0.05, price: 2 }])
    const { container } = renderSearch()

    expect(container.querySelector('details')).toBeNull()
    expect(screen.queryByText('Hidden by you')).toBeNull()
    const summary = screen.getByRole('heading', { name: /Hidden results/ })
    expect(summary.textContent).toBe('Hidden results')

    expect(screen.queryByRole('region', { name: 'Automatically set aside' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(2)
    const hidden = screen.getByRole('region', { name: 'Hidden results' })
    expect(within(hidden).getAllByRole('button', { name: 'Restore' })).toHaveLength(2)
    expect(within(hidden).queryByText(/Saved for this search only/)).toBeNull()
  })

  it('shows a small bottle in main results even when the query specifies a different size', () => {
    search.query = 'Campari 1L'
    stream([spritz])
    const { container } = renderSearch()
    expect(container.querySelector('details')).toBeNull()
    expect(screen.getByRole('button', { name: 'Hide this result' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Hidden results' })).toBeNull()
  })

  it('shows hidden-only results and restores an individually hidden offer into main results', async () => {
    search.query = 'Campari 1L'
    seedHidden(search.query)
    stream([spritz])
    const { container } = renderSearch()
    expect(container.querySelector('details')).toBeNull()
    expect(screen.getByRole('region', { name: 'Hidden results' })).toBeTruthy()
    expect(screen.getByText(/You have hidden items or keywords/)).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Automatically set aside' })).toBeNull()

    const item = screen.getByText(`Drinkas · ${spritz.title}`).closest('li')!
    await userEvent.click(within(item).getByRole('button', { name: 'Restore' }))
    expect(screen.getByRole('button', { name: 'Hide this result' })).toBeTruthy()
    expect(JSON.parse(window.localStorage.getItem(DISMISSED_KEY)!)).toEqual([])

    await userEvent.click(within(screen.getByRole('region', { name: 'Hidden results' })).getByRole('button', { name: 'Restore' }))
    expect(screen.queryByRole('region', { name: 'Hidden results' })).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_KEYWORDS_KEY)!)).toEqual([])
  })

  it('can hide and undo a matching offer regardless of size', async () => {
    search.query = 'Campari 1L'
    stream([spritz])
    renderSearch()
    await userEvent.click(screen.getByRole('button', { name: 'Hide this result' }))
    expect(screen.queryByRole('region', { name: 'Automatically set aside' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Hidden results' })).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('button', { name: 'Hide this result' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Hidden results' })).toBeNull()
  })

  it('omits the area when there are no saved exclusions for this query', () => {
    seedHidden('Aperol')
    stream([bottle])
    const { container } = renderSearch()
    expect(container.querySelector('details')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Hidden results' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Hide this result' })).toBeTruthy()
  })

  it('only hides a former automatic keyword when explicitly chosen, and restores it to main results', async () => {
    stream([spritz])
    renderSearch()
    expect(screen.queryByRole('heading', { name: /Hidden results/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Spritz' }))
    const summary = screen.getByRole('heading', { name: /Hidden results/ })
    expect(summary.textContent).not.toContain('automatic')
    expect(summary.textContent).toBe('Hidden results')
    expect(screen.getByText('Keyword · “Spritz” · 1 item hidden')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Hide this result' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    expect(screen.queryByRole('heading', { name: /Hidden results/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Hide this result' })).toBeTruthy()
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_KEYWORDS_KEY)!)).toEqual([])
  })

  it('requires all name tokens while retaining explicit keyword exclusions', async () => {
    search.query = 'Koskenkorva Vodka'
    window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(hideKeyword([], search.query, 'Passionfruit')))
    stream([
      { ...bottle, title: 'Degtinė KOSKENKORVA, 1 l' },
      { ...bottle, title: 'Degtinė GRADUS VODKA', price: 9 },
      { ...bottle, title: 'KOSKENKORVA VODKA 1L', price: 21 },
      { ...bottle, title: 'KOSKENKORVA VODKA PASSIONFRUIT, 0,5l', volumeL: 0.5, price: 12 },
    ])
    const { container } = renderSearch()
    expect(container.querySelector('main article')?.textContent).toContain('KOSKENKORVA VODKA')
    expect(container.querySelector('main article')?.textContent).not.toContain('GRADUS')
    expect(screen.getByText('Keyword · “Passionfruit” · 1 item hidden')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Automatically set aside' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(1)
  })

  it('counts overlapping keywords independently, dedupes offers and puts unmatched rules last', async () => {
    seedHidden()
    const rules = hideKeyword(hideKeyword(hideKeyword([], 'Campari', 'Spritz'), 'Campari', '0.175'), 'Aperol', 'Bitter')
    window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(hideKeyword(rules, 'Campari', 'Missing')))
    const otherStore = { ...spritz, storeId: 'gerimas', storeName: 'Gerimas' }
    stream([bottle, spritz, otherStore, { ...otherStore, sourceId: 'pricelio' }, { ...spritz, title: 'Other Spritz 0.175L' }])
    const { rerender } = renderSearch()

    const summary = screen.getByRole('heading', { name: /Hidden results/ })
    expect(summary.textContent).toBe('Hidden results')
    expect(screen.getByText('Keyword · “Spritz” · 1 item hidden')).toBeTruthy()
    expect(screen.getByText('Keyword · “0.175” · 1 item hidden')).toBeTruthy()
    expect(screen.getByText('Keyword · “Missing” · no current matches')).toBeTruthy()
    const keywordRows = within(screen.getByRole('region', { name: 'Hidden results' }))
      .getAllByRole('listitem').filter((row) => row.textContent?.startsWith('Keyword'))
    expect(keywordRows.map((row) => row.textContent)).toEqual([
      'Keyword · “0.175” · 1 item hiddenRestore',
      'Keyword · “Spritz” · 1 item hiddenRestore',
      'Keyword · “Missing” · no current matchesRestore',
    ])

    stream([bottle, spritz, otherStore, { ...spritz, storeId: 'rimi', price: 4 }])
    rerender(<SearchApp />)
    expect(summary.textContent).toBe('Hidden results')
    expect(screen.getByText('Keyword · “Spritz” · 2 items hidden')).toBeTruthy()

    const row = screen.getByText('Keyword · “Spritz” · 2 items hidden').closest('li')!
    await userEvent.click(within(row).getByRole('button', { name: 'Restore' }))
    expect(summary.textContent).toBe('Hidden results')
    expect(screen.getByText('Keyword · “0.175” · 2 items hidden')).toBeTruthy()
    const unmatched = screen.getByText('Keyword · “Missing” · no current matches').closest('li')!
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_KEYWORDS_KEY)!)).toHaveLength(3)
    await userEvent.click(within(unmatched).getByRole('button', { name: 'Restore' }))
    expect(screen.queryByText(/Keyword · “Missing”/)).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_KEYWORDS_KEY)!)).toHaveLength(2)
  })

  it('updates keyword counts when the size filter changes', async () => {
    window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(hideKeyword([], 'Campari', 'Spritz')))
    stream([
      bottle,
      { ...bottle, title: 'Campari Bitter 0.7L', volumeL: 0.7, price: 15 },
      { ...spritz, title: 'Campari Spritz 0.7L', volumeL: 0.7, price: 10 },
    ])
    renderSearch()
    const summary = screen.getByRole('heading', { name: /Hidden results/ })
    expect(summary.textContent).toBe('Hidden results')
    expect(screen.getByText('Keyword · “Spritz” · 1 item hidden')).toBeTruthy()
    await userEvent.click(within(screen.getByRole('group', { name: 'Size' })).getByRole('button', { name: '1 L' }))
    expect(summary.textContent).toBe('Hidden results')
    expect(screen.getByText('Keyword · “Spritz” · no current matches')).toBeTruthy()
  })

  it('moves a saved unmatched rule ahead of unmatched rules when new matching offers arrive', () => {
    const rules = hideKeyword(hideKeyword([], 'Campari', 'Spritz'), 'Campari', 'Missing')
    window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(rules))
    stream([bottle])
    const { rerender } = renderSearch()
    const rows = () => within(screen.getByRole('region', { name: 'Hidden results' }))
      .getAllByRole('listitem').map((row) => row.textContent)

    expect(rows()).toEqual([
      'Keyword · “Missing” · no current matchesRestore',
      'Keyword · “Spritz” · no current matchesRestore',
    ])

    stream([bottle, spritz])
    rerender(<SearchApp />)
    expect(rows()).toEqual([
      'Keyword · “Spritz” · 1 item hiddenRestore',
      'Keyword · “Missing” · no current matchesRestore',
    ])
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_KEYWORDS_KEY)!)).toEqual(rules)
  })
})

describe('Offer fulfilment badges', () => {
  it('links the seller name and thumbnail to the product, with no separate offer action', () => {
    const url = 'https://drinkas.lt/campari'
    stream([{ ...bottle, url }, spritz])
    const { container } = renderSearch()
    const cards = container.querySelectorAll('article')
    const links = within(cards[1]).getAllByRole('link', { name: /Open Drinkas product page/ })
    expect(links).toHaveLength(2)
    for (const link of links) {
      expect(link.getAttribute('href')).toBe(url)
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
    expect(links[1].textContent?.trim()).toBe('Drinkas')
    expect(screen.queryByText(/View offer/)).toBeNull()
    const websiteLink = within(cards[0]).getAllByRole('link', { name: /Open Drinkas website/ })[1]
    expect(websiteLink.textContent?.trim()).toBe('Drinkas · website')
  })

  it.each([true, false])('identifies retailer search links, including legacy cached offers (metadata: %s)', (metadata) => {
    const url = 'https://barbora.lt/paieska?q=Campari'
    stream([{ ...bottle, storeId: 'maxima', storeName: 'Maxima', sourceId: 'pricelio', url, ...(metadata ? { urlKind: 'search' as const } : {}) }])
    const { container } = renderSearch()
    const card = container.querySelector('article')!

    expect(within(card).getByText(/· search/)).toBeTruthy()
    expect(within(card).getAllByRole('link', { name: /Open Maxima search results/ }).map(link => link.getAttribute('href')))
      .toEqual([url, url])
  })

  it('labels an explicit website destination even when it is provided as the offer URL', () => {
    stream([{ ...bottle, url: 'https://drinkas.lt', urlKind: 'website' }])
    renderSearch()

    expect(screen.getByText(/· website/)).toBeTruthy()
    expect(screen.getAllByRole('link', { name: /Open Drinkas website/ })).toHaveLength(2)
  })

  it('renders a plain seller name and unlinked thumbnail when no destination exists', () => {
    stream([{ ...bottle, storeId: 'unknown', storeName: 'Unknown seller', url: null }])
    const { container } = renderSearch()
    const card = container.querySelector('article')!

    expect(within(card).getByText('Unknown seller')).toBeTruthy()
    expect(within(card).queryByRole('link')).toBeNull()
    expect(card.querySelector('a svg')).toBeNull()
  })

  it('marks delivery as included in both prices without presenting it as another charge', async () => {
    stream([{ ...bottle, regularPrice: 25 }])
    const { container } = renderSearch()
    const card = container.querySelector('article')!

    expect(within(card).getAllByText('€20.00')).toHaveLength(2)
    expect(within(card).getByText('−20%')).toBeTruthy()
    expect(within(card).getByText(/\+ €4\.99 delivery$/)).toBeTruthy()
    await userEvent.click(screen.getAllByRole('switch', { name: 'Include delivery cost' })[0])

    expect(within(card).getAllByText('€24.99')).toHaveLength(2)
    expect(within(card).getByText('€29.99')).toBeTruthy()
    expect(within(card).getByText(/€4\.99 delivery included$/)).toBeTruthy()
    expect(within(card).queryByText(/\+ €4\.99 delivery$/)).toBeNull()
    expect(screen.queryByText(/Prices include delivery, or local pickup where available/)).toBeNull()

    await userEvent.click(screen.getAllByRole('switch', { name: 'Include delivery cost' })[0])
    expect(within(card).getAllByText('€20.00')).toHaveLength(2)
    expect(within(card).getByText(/\+ €4\.99 delivery$/)).toBeTruthy()
    expect(screen.queryByText(/Prices include delivery, or local pickup where available/)).toBeNull()
  })

  it('keeps unknown delivery fees explicitly estimated when included', async () => {
    stream([{ ...bottle, storeId: 'balticxl', storeName: 'Baltic XL' }])
    renderSearch()
    await userEvent.click(screen.getByLabelText('Settings'))
    await userEvent.selectOptions(screen.getAllByRole('combobox', { name: 'My city' })[0], 'Kaunas')
    await userEvent.click(screen.getAllByRole('switch', { name: 'Include delivery cost' })[0])

    expect(screen.getByText(/~€4\.99 delivery included \(est\.\)$/)).toBeTruthy()
  })

  it('does not describe an alternative courier fee as included when local pickup is used', async () => {
    stream([{ ...bottle, storeId: 'rimi', storeName: 'Rimi' }])
    const { container } = renderSearch()
    const card = container.querySelector('article')!
    await userEvent.click(screen.getByLabelText('Settings'))
    await userEvent.selectOptions(screen.getAllByRole('combobox', { name: 'My city' })[0], 'Vilnius')
    await userEvent.click(screen.getAllByRole('switch', { name: 'Include delivery cost' })[0])

    expect(within(card).getAllByText('€20.00')).toHaveLength(2)
    expect(within(card).getByText('🏬 free pickup')).toBeTruthy()
    expect(within(card).getByText(/or .* \+€3\.99 delivery$/)).toBeTruthy()
    expect(within(card).queryByText(/delivery included/)).toBeNull()
  })

  it('leaves in-store prices unchanged when delivery is included', async () => {
    stream([{ ...bottle, channel: 'offline' }])
    const { container } = renderSearch()
    await userEvent.click(screen.getAllByRole('switch', { name: 'Include delivery cost' })[0])
    const card = container.querySelector('article')!

    expect(within(card).getAllByText('€20.00')).toHaveLength(2)
    expect(within(card).getByText('🏪 in store')).toBeTruthy()
    expect(within(card).queryByText(/delivery included/)).toBeNull()
  })

  it('continues to identify free delivery without suggesting an extra fee', async () => {
    stream([{ ...bottle, price: 300 }])
    const { container } = renderSearch()
    await userEvent.click(screen.getAllByRole('switch', { name: 'Include delivery cost' })[0])
    const card = container.querySelector('article')!

    expect(within(card).getAllByText('€300.00')).toHaveLength(2)
    expect(within(card).getByText('🚚 free delivery')).toBeTruthy()
  })

  it('shows known size and strength with the package price without adding source chips', () => {
    stream([{ ...bottle, sourceId: 'pricelio' }])
    const { container } = renderSearch()
    const card = container.querySelector('article')!

    expect(card.textContent).toContain('/1 L · 25% ABV')
    expect(within(card).queryByText('via pricelio')).toBeNull()
    expect(within(card).getByText(/\+ €4\.99 delivery$/)).toBeTruthy()
  })

  it('keeps pickup and free-delivery badges concise and clear', () => {
    stream([
      { ...bottle, storeId: 'rimi', storeName: 'Rimi', sourceId: 'pricelio' },
      { ...bottle, storeId: 'gerimas', storeName: 'Gėrimas.lt', sourceId: 'gerimas' },
    ])
    renderSearch()

    expect(screen.getByText('🏬 free pickup')).toBeTruthy()
    expect(screen.getByText('free delivery from €80.00')).toBeTruthy()
    expect(screen.queryByText(/free pickup ·/)).toBeNull()
  })
})

describe('Shopping copy', () => {
  it('records the best available offer when a stream errors after returning results', () => {
    vi.mocked(useSearchStream).mockReturnValue({
      query: search.query, sources: [], offers: [bottle, spritz], done: true, error: 'Search stream failed',
    })
    renderSearch()

    const history = JSON.parse(window.localStorage.getItem(HISTORY_KEY)!)
    expect(history.find((entry: { query: string }) => entry.query === search.query).best)
      .toMatchObject({ storeName: 'Drinkas' })
  })

  it('keeps current results and the search query when clearing only the input', async () => {
    stream([bottle])
    renderSearch()
    const card = screen.getByRole('article')

    await userEvent.click(screen.getByRole('button', { name: 'Clear search text' }))

    expect((screen.getByRole('combobox', { name: 'Product name' }) as HTMLInputElement).value).toBe('')
    expect(screen.getByRole('article')).toBe(card)
    expect(search.query).toBe('Campari')
    expect(vi.mocked(useSearchStream).mock.lastCall?.[0]).toBe('Campari')
  })

  it('removes recent and pinned searches without opening them', async () => {
    search.query = ''
    const history = togglePin(recordSearch(recordSearch([], 'Campari'), 'Lillet'), 'Campari')
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    renderSearch()

    await userEvent.click(screen.getByRole('button', { name: 'Remove "Campari" from recent and pinned searches' }))
    expect(screen.queryByRole('button', { name: 'Remove "Campari" from recent and pinned searches' })).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(HISTORY_KEY)!).map((entry: { query: string }) => entry.query))
      .toEqual(['Lillet'])

    await userEvent.click(screen.getByRole('button', { name: 'Remove "Lillet" from recent and pinned searches' }))
    expect(screen.queryByRole('heading', { name: 'Recent & pinned' })).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(HISTORY_KEY)!)).toEqual([])
    expect(screen.getByRole('combobox', { name: 'Product name' }).getAttribute('value')).toBe('')
  })

  it('keeps the home page focused on search without introductory copy', () => {
    search.query = ''
    renderSearch()

    expect(screen.getByRole('combobox', { name: 'Product name' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
    expect(screen.queryByText(/Compare prices per litre/)).toBeNull()
  })

  it('does not claim that delivery estimates are specific to the selected city', async () => {
    vi.mocked(useSearchStream).mockReturnValue({
      query: search.query, offers: [bottle], done: true, error: null,
      sources: [{ id: 'drinkas', name: 'Drinkas', status: 'ok', count: 1, cached: false }],
    })
    renderSearch()
    await userEvent.click(screen.getByLabelText('Settings'))
    await userEvent.selectOptions(screen.getAllByRole('combobox', { name: 'My city' })[0], 'Klaipėda')

    expect(screen.getByText(/delivery fees are estimates; confirm at checkout/)).toBeTruthy()
    expect(screen.queryByText(/delivery fees are estimates for Vilnius/)).toBeNull()
  })

})

describe('Store filter', () => {
  const src = (id: string, name: string, count: number): SourceState => ({ id, name, status: 'ok', count, cached: false })
  const sources = [src('drinkas', 'Drinkas', 2), src('rimi', 'Rimi', 1), src('gerimas', 'Gėrimas.lt', 0)]
  const rimiBottle: Offer = {
    ...bottle, storeId: 'rimi', storeName: 'Rimi', sourceId: 'rimi',
    title: 'Campari Bitter 0.7L', volumeL: 0.7, price: 15,
  }
  const openFilter = async () => {
    await userEvent.click(screen.getByRole('button', { name: /click for details/ }))
    return screen.getByRole('group', { name: 'Store filter' })
  }

  it('toggles individual stores and keeps empty sources non-interactive', async () => {
    stream([bottle, spritz, rimiBottle], sources)
    renderSearch()
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(3)

    const filter = await openFilter()
    expect(within(filter).queryByRole('button', { name: /Gėrimas/ })).toBeNull()
    expect(within(filter).getByText(/Gėrimas/)).toBeTruthy()

    const drinkas = within(filter).getByRole('button', { name: /Drinkas/ })
    expect(drinkas.getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(drinkas)
    expect(drinkas.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(1)

    await userEvent.click(drinkas)
    expect(drinkas.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(3)
  })

  it('shows how many offers actually match the query, not a store\'s raw (often noisy) search-hit count', async () => {
    // A source can report many raw hits from its own loose/fuzzy search engine while none of
    // them actually contain the query text — the chip must reflect the latter, not the former.
    const noisySource = src('gerimas', 'Gėrimas.lt', 45)
    stream(
      [bottle, { ...bottle, storeId: 'gerimas', storeName: 'Gėrimas.lt', sourceId: 'gerimas', title: 'Completely unrelated item' }],
      [src('drinkas', 'Drinkas', 1), noisySource],
    )
    renderSearch()
    const filter = await openFilter()

    // Gėrimas.lt had 45 raw hits from its own search but zero that match the query text,
    // so it must render greyed-out/non-interactive like a genuinely empty source — and with
    // no count shown at all, since a bare "0" would add nothing the gray color doesn't already say.
    expect(within(filter).queryByRole('button', { name: /Gėrimas/ })).toBeNull()
    expect(within(filter).getByText('Gėrimas.lt').closest('li')?.textContent).toBe('Gėrimas.lt')
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(1)
  })

  it('switches all stores off and on via the All chip', async () => {
    stream([bottle, spritz, rimiBottle], sources)
    renderSearch()

    const filter = await openFilter()
    const all = within(filter).getByRole('button', { name: 'All' })
    expect(all.getAttribute('aria-pressed')).toBe('true')

    await userEvent.click(all)
    expect(screen.queryByRole('button', { name: 'Hide this result' })).toBeNull()
    expect(screen.getByText(/Some stores are switched off in the filter above/)).toBeTruthy()

    await userEvent.click(all)
    expect(all.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(3)
  })

  it('re-enables one disabled store with the All chip and resets the filter on a new search', async () => {
    stream([bottle, spritz, rimiBottle], sources)
    const { rerender } = renderSearch()

    const filter = await openFilter()
    await userEvent.click(within(filter).getByRole('button', { name: /Rimi/ }))
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(2)
    await userEvent.click(within(filter).getByRole('button', { name: 'All' }))
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(3)

    await userEvent.click(within(filter).getByRole('button', { name: /Drinkas/ }))
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(1)

    search.query = 'Aperol'
    stream([{ ...bottle, title: 'Aperol 1L' }, { ...rimiBottle, title: 'Aperol 0.7L' }], sources)
    rerender(<SearchApp />)
    expect(screen.getAllByRole('button', { name: 'Hide this result' })).toHaveLength(2)
  })
})
