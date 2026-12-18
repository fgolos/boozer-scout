import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BasketApp from '@/components/BasketApp'
import type { BasketListItem } from '@/lib/basketList'
import type { BasketItemState } from '@/lib/useBasketStream'
import type { Offer } from '@/lib/types'

const basket = vi.hoisted(() => ({
  items: [
    { id: 'item-1', query: 'Amaro Averna' },
    { id: 'item-2', query: 'Amaro & Averna' },
  ] as BasketListItem[],
  stream: {} as Record<string, BasketItemState>,
  city: null as string | null,
  update: vi.fn<(update: (list: BasketListItem[]) => BasketListItem[]) => void>(),
}))

vi.mock('@/lib/useBasketList', async () => {
  const { useState } = await import('react')
  return {
    useBasketList: () => {
      const [items, setItems] = useState(basket.items)
      return [items, (update: (list: BasketListItem[]) => BasketListItem[]) => {
        basket.update(update)
        setItems(update)
      }]
    },
  }
})
vi.mock('@/lib/useBasketStream', () => ({ useBasketStream: () => basket.stream }))
vi.mock('@/lib/usePrefs', () => ({
  CITIES: ['Vilnius'],
  usePrefs: () => [{ city: basket.city }, vi.fn()],
}))

afterEach(cleanup)

beforeEach(() => {
  basket.items = [
    { id: 'item-1', query: 'Amaro Averna' },
    { id: 'item-2', query: 'Amaro & Averna' },
  ]
  basket.stream = {}
  basket.city = null
  basket.update.mockClear()
})

const offer = (volumeL: number, price: number): Offer => ({
  storeId: 'drinkas',
  storeName: 'Drinkas',
  sourceId: 'drinkas',
  title: `Amaro Averna ${volumeL}L`,
  url: `https://drinkas.lt/averna-${volumeL}`,
  imageUrl: null,
  price,
  regularPrice: null,
  volumeL,
  packCount: 1,
  abv: 29,
  inStock: true,
  channel: 'online',
  updatedAt: null,
  shelfPriceEstimateEligible: false,
})

const readyOffers = () => {
  basket.stream = {
    'Amaro Averna': {
      query: 'Amaro Averna',
      offers: [offer(0.7, 23.99), offer(1, 30.39)],
      done: true,
      error: null,
    },
  }
}

describe('BasketApp', () => {
  it('adds free-text queries as flexible basket items', async () => {
    const user = userEvent.setup()
    render(<BasketApp />)

    await user.type(screen.getByRole('textbox', { name: 'Product name' }), 'Campari')
    await user.click(screen.getByRole('button', { name: 'Add' }))

    const updated = basket.update.mock.lastCall?.[0](basket.items)
    const added = updated?.[updated.length - 1]
    expect(added).toMatchObject({ query: 'Campari' })
    expect(added).not.toHaveProperty('selection')
  })

  it('expands and collapses all item details, closes actions and leaves basket preferences untouched', async () => {
    const user = userEvent.setup()
    render(<BasketApp />)
    const actions = screen.getByRole('button', { name: 'Basket actions' })
    const options = screen.getAllByRole('button', { name: /^Options for/ })
    await user.click(actions)
    expect(screen.getByRole('button', { name: 'Collapse all' }).hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Expand all' }))
    expect(options.every((button) => button.getAttribute('aria-expanded') === 'true')).toBe(true)
    expect(actions.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(actions)
    await user.click(actions)
    expect(screen.getByRole('button', { name: 'Expand all' }).hasAttribute('disabled')).toBe(true)
    await user.keyboard('{Escape}')
    await user.click(options[0])
    await user.click(actions)
    expect(screen.getByRole('button', { name: 'Expand all' }).hasAttribute('disabled')).toBe(false)
    expect(screen.getByRole('button', { name: 'Collapse all' }).hasAttribute('disabled')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Collapse all' }))
    expect(options.every((button) => button.getAttribute('aria-expanded') === 'false')).toBe(true)
    expect(actions.getAttribute('aria-expanded')).toBe('false')
    expect(basket.update).not.toHaveBeenCalled()
  })

  it('hides city controls and puts clearing behind basket actions beside Add', async () => {
    const user = userEvent.setup()
    render(<BasketApp />)
    expect(screen.queryByRole('combobox', { name: 'My city' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear basket' })).toBeNull()
    await user.click(screen.getByLabelText('Basket actions'))
    await user.click(screen.getByRole('button', { name: 'Clear basket' }))
    expect(screen.getByText('Your basket is empty')).toBeTruthy()
    expect(screen.queryByLabelText('Basket actions')).toBeNull()
  })

  it('shows item prices, fulfilment fee and store total in checkout order without a repeated subtotal', () => {
    basket.items = [{ id: 'item-1', query: 'Amaro Averna' }, { id: 'item-2', query: 'Campari' }]
    readyOffers()
    basket.stream.Campari = {
      query: 'Campari',
      offers: [{ ...offer(1, 20), title: 'Campari 1L' }],
      done: true,
      error: null,
    }
    render(<BasketApp />)
    const order = screen.getByRole('region', { name: 'Drinkas order' })
    const lines = within(order).getAllByRole('listitem')
    expect(lines.map((line) => line.textContent)).toEqual(['Amaro Averna 1L · 1 L€30.39', 'Campari 1L · 1 L€20.00'])
    expect(within(order).getAllByRole('term').map((term) => term.textContent)).toEqual(['Delivery', 'Store total'])
    expect(within(order).getAllByRole('definition').map((value) => value.textContent)).toEqual(['€4.99', '€55.38'])
    expect(order.textContent).not.toContain('subtotal')
    expect(order.textContent?.indexOf('Delivery')).toBeGreaterThan(order.textContent?.indexOf('Campari') ?? 0)
    expect(within(order).getByText('€55.38').className).toContain('tabular-nums')
  })

  it('sorts basket items, plan stores, and items within each store alphabetically', () => {
    basket.items = [
      { id: 'item-1', query: 'Campari', storeId: 'maxima' },
      { id: 'item-2', query: 'Chinola Pineapple', storeId: 'drinkas' },
      { id: 'item-3', query: 'Amaro Averna', storeId: 'drinkas' },
    ]
    basket.stream = {
      Campari: {
        query: 'Campari',
        offers: [{ ...offer(1, 15), storeId: 'maxima', storeName: 'Maxima / Barbora', title: 'Campari Bitter 1L', channel: 'offline' }],
        done: true,
        error: null,
      },
      'Chinola Pineapple': {
        query: 'Chinola Pineapple',
        offers: [{ ...offer(0.7, 20), title: 'Chinola Pineapple 700ml', channel: 'offline' }],
        done: true,
        error: null,
      },
      'Amaro Averna': {
        query: 'Amaro Averna',
        offers: [{ ...offer(1, 30), title: 'Amaro Averna 1L', channel: 'offline' }],
        done: true,
        error: null,
      },
    }

    render(<BasketApp />)

    expect(screen.getAllByRole('button', { name: /^Options for/ }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Options for Amaro Averna',
      'Options for Campari',
      'Options for Chinola Pineapple',
    ])
    const orders = screen.getAllByRole('region').filter((region) => region.getAttribute('aria-label')?.endsWith('order'))
    expect(orders.map((order) => order.getAttribute('aria-label'))).toEqual(['Drinkas order', 'Maxima / Barbora order'])
    expect(within(orders[0]).getAllByRole('listitem').map((line) => line.textContent)).toEqual([
      'Amaro Averna 1L · 1 L€30.00',
      'Chinola Pineapple 700ml · 700 ml€20.00',
    ])
  })

  it.each([
    { storeId: 'gerimas', price: 80, channel: 'online' as const, city: null, label: 'Delivery' },
    { storeId: 'amberdrinks', price: 20, channel: 'online' as const, city: 'Vilnius', label: 'Pickup' },
    { storeId: 'drinkas', price: 20, channel: 'offline' as const, city: null, label: 'In store' },
  ])('shows a zero fulfilment fee accurately for $label', ({ storeId, price, channel, city, label }) => {
    basket.city = city
    basket.items = [{ id: 'item-1', query: 'Amaro Averna' }]
    readyOffers()
    basket.stream['Amaro Averna'].offers = [{ ...offer(1, price), storeId, channel }]
    render(<BasketApp />)

    const order = screen.getByRole('region', { name: /order$/ })
    expect(within(order).getByText(label)).toBeTruthy()
    expect(within(order).getAllByRole('definition').map((value) => value.textContent)).toEqual([
      '€0.00',
      `€${price.toFixed(2)}`,
    ])
  })

  it('keeps search links inside each expandable card and removes the introductory text', async () => {
    const user = userEvent.setup()
    render(<BasketApp />)

    expect(screen.queryByText(/Add every bottle you want/)).toBeNull()
    expect(screen.queryByText(/Choose a bottle size in each/)).toBeNull()
    expect(screen.queryByRole('link', { name: 'Search for Amaro Averna' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Options for Amaro Averna' }))
    const averna = screen.getByRole('link', { name: 'Search for Amaro Averna' })
    expect(averna.getAttribute('href')).toBe('/?q=Amaro%20Averna')
    expect(averna.hasAttribute('target')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Options for Amaro & Averna' }))
    const specialCharacters = screen.getByRole('link', { name: 'Search for Amaro & Averna' })
    expect(specialCharacters.getAttribute('href')).toBe('/?q=Amaro%20%26%20Averna')
    expect(specialCharacters.hasAttribute('target')).toBe(false)
  })

  it('updates quantity without expanding the card, recalculates totals and preserves size', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'item-1', query: 'Amaro Averna', volumeL: 1 }]
    readyOffers()
    render(<BasketApp />)
    const options = screen.getByRole('button', { name: 'Options for Amaro Averna' })
    const decrease = screen.getByRole('button', { name: 'Decrease quantity for Amaro Averna' })
    expect(decrease.hasAttribute('disabled')).toBe(true)
    await user.click(decrease)
    expect(basket.update).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Increase quantity for Amaro Averna' }))
    expect(options.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByLabelText('Quantity of Amaro Averna').textContent).toBe('2')
    expect(screen.getAllByText('€65.77')).toHaveLength(2)
    expect(screen.queryByText(/ each$/)).toBeNull()
    expect(within(screen.getByRole('link', { name: 'Open Drinkas product page (opens in a new tab)' })).getByText('€60.78')).toBeTruthy()
    expect(basket.update.mock.lastCall?.[0](basket.items)).toEqual([
      { id: 'item-1', query: 'Amaro Averna', volumeL: 1, quantity: 2 },
    ])
    await user.click(options)
    const sizes = screen.getByRole('group', { name: 'Bottle size for Amaro Averna' })
    const selected = within(sizes).getByRole('button', { name: '1 L' })
    const table = screen.getByRole('table', { name: 'Store offers' })
    expect(within(table).getByRole('columnheader', { name: 'Price, €' })).toBeTruthy()
    const row = within(table).getByRole('row', { name: /Drinkas/ })
    expect(within(row).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['1 L', '30.39', '30.39'])
    expect(selected.className).toContain('bg-indigo-200 border-indigo-300 text-indigo-900')
    expect(within(sizes).getByRole('button', { name: '700 ml' }).className).toContain('bg-white border-gray-200')
    await user.click(within(sizes).getByRole('button', { name: '700 ml' }))
    await user.click(within(sizes).getByRole('button', { name: '1 L' }))
    expect(within(table).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['700 ml', '23.99', '34.27'])
    expect(screen.getByLabelText('Quantity of Amaro Averna').textContent).toBe('2')
    expect(screen.getAllByText('€52.97')).toHaveLength(2)
    await user.click(decrease)
    expect(screen.getAllByText('€28.98')).toHaveLength(2)
    expect(decrease.hasAttribute('disabled')).toBe(true)
  })

  it('restricts candidates to a selected store and lets the user release that lock', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'item-1', query: 'Amaro Averna', volumeL: 1, storeId: 'drinkas' }]
    basket.stream = {
      'Amaro Averna': {
        query: 'Amaro Averna',
        offers: [
          offer(1, 30),
          { ...offer(1, 19), storeId: 'gerimas', storeName: 'Gėrimas.lt', sourceId: 'gerimas' },
          { ...offer(1, 10), storeId: 'rimi', storeName: 'Rimi', sourceId: 'rimi', title: 'Unrelated product 1L' },
          { ...offer(1, 10), storeId: 'amberdrinks', storeName: 'Amber Drinks', sourceId: 'amberdrinks', inStock: false },
          { ...offer(0.7, 10), storeId: 'balticxl', storeName: 'Baltic XL', sourceId: 'balticxl' },
        ],
        done: true,
        error: null,
      },
    }
    render(<BasketApp />)

    expect(screen.getByText(/1 L · Drinkas/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Options for Amaro Averna' }))
    const storeSelect = screen.getByRole('combobox', { name: 'Store for Amaro Averna' })
    expect([...storeSelect.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      'Any store',
      'Drinkas',
      'Gėrimas.lt',
    ])
    expect(within(screen.getByRole('table', { name: 'Store offers' })).queryByText('Gėrimas.lt')).toBeNull()

    await user.selectOptions(storeSelect, '')

    expect(within(screen.getByRole('table', { name: 'Store offers' })).getByRole('row', { name: /Gėrimas\.lt/ })).toBeTruthy()
    expect(basket.update.mock.lastCall?.[0](basket.items)).toEqual([
      { id: 'item-1', query: 'Amaro Averna', volumeL: 1 },
    ])
  })

  it('restores a saved quantity and removes a complete card', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'item-1', query: 'Amaro Averna', quantity: 3 }]
    readyOffers()
    render(<BasketApp />)
    expect(screen.getByLabelText('Quantity of Amaro Averna').textContent).toBe('3')
    expect(screen.getAllByText('€96.16')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Remove Amaro Averna' }))
    expect(screen.getByText('Your basket is empty')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Options for Amaro Averna' })).toBeNull()
  })

  it('lets a single-store item switch sizes, recalculates totals and restores best €/L for Any size', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'item-1', query: 'Amaro Averna' }]
    readyOffers()
    render(<BasketApp />)

    expect(screen.getAllByText('€35.38')).toHaveLength(2)
    const options = screen.getByRole('button', { name: 'Options for Amaro Averna' })
    expect(options.textContent).toContain('Any size · Drinkas')
    await user.click(options)
    const sizes = screen.getByRole('group', { name: 'Bottle size for Amaro Averna' })
    expect(within(sizes).getByRole('button', { name: 'Any size' }).getAttribute('aria-pressed')).toBe('true')
    const storeSelect = screen.getByRole('combobox', { name: 'Store for Amaro Averna' })
    expect([...storeSelect.querySelectorAll('option')].map((option) => option.textContent)).toEqual(['Drinkas'])
    expect(storeSelect.className).toContain('rounded-full')
    expect(storeSelect.className).toContain('bg-white')
    expect(storeSelect.className).toContain('border-gray-200')
    expect(storeSelect.className).toContain('text-gray-700')
    const table = screen.getByRole('table', { name: 'Store offers' })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Store', 'Volume', 'Price, €', '€/L'])
    const storeOffer = within(table).getByRole('row', { name: /Drinkas/ })
    expect(within(storeOffer).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['1 L', '30.39', '30.39'])
    expect(storeOffer.lastElementChild?.className).toContain('font-bold text-gray-900')
    expect(within(storeOffer).getByRole('link', { name: /Drinkas/ }).getAttribute('href')).toBe('https://drinkas.lt/averna-1')
    const searchOffers = screen.getByRole('link', { name: 'Search for Amaro Averna' })
    expect(sizes.parentElement?.parentElement).toBe(searchOffers.parentElement)

    await user.click(within(sizes).getByRole('button', { name: '700 ml' }))
    expect(within(sizes).getByRole('button', { name: '700 ml' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByText('€28.98')).toHaveLength(2)
    expect(within(table).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['700 ml', '23.99', '34.27'])
    expect(screen.getByRole('link', { name: 'Open Drinkas product page (opens in a new tab)' }).getAttribute('href')).toBe('https://drinkas.lt/averna-0.7')
    expect(basket.update.mock.lastCall?.[0](basket.items)).toEqual([{ id: 'item-1', query: 'Amaro Averna', volumeL: 0.7 }])

    await user.click(within(sizes).getByRole('button', { name: '1 L' }))
    expect(options.textContent).toContain('700 ml / 1 L')
    expect(within(sizes).getByRole('button', { name: '700 ml' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByText('€35.38')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Open Drinkas product page (opens in a new tab)' }).getAttribute('href')).toBe('https://drinkas.lt/averna-1')
    await user.click(within(sizes).getByRole('button', { name: 'Any size' }))
    expect(screen.getAllByText('€35.38')).toHaveLength(2)
    expect(within(sizes).getByRole('button', { name: 'Any size' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('shows the only matching size and store without redundant Any options', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'item-1', query: 'Amaro Averna' }]
    basket.stream = {
      'Amaro Averna': {
        query: 'Amaro Averna',
        offers: [
          offer(1, 30),
          { ...offer(1, 20), storeId: 'gerimas', storeName: 'Gėrimas.lt', sourceId: 'gerimas' },
        ],
        done: true,
        error: null,
      },
    }

    render(<BasketApp />)

    const options = screen.getByRole('button', { name: 'Options for Amaro Averna' })
    expect(options.textContent).toContain('1 L · 2 stores')
    await user.click(options)
    const sizes = screen.getByRole('group', { name: 'Bottle size for Amaro Averna' })
    expect(within(sizes).queryByRole('button', { name: 'Any size' })).toBeNull()
    const onlySize = within(sizes).getByRole('button', { name: '1 L' })
    expect(onlySize.getAttribute('aria-pressed')).toBe('true')
    expect(onlySize.className).toContain('bg-indigo-200 border-indigo-300 text-indigo-900')
    const stores = screen.getByRole('combobox', { name: 'Store for Amaro Averna' })
    expect([...stores.querySelectorAll('option')].map((option) => option.textContent)).toEqual([
      'Any store',
      'Drinkas',
      'Gėrimas.lt',
    ])
  })

  it('uses the sole matching size as an implicit selection without saving a constraint', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'item-1', query: 'Chinola Pineapple', storeId: 'balticxl' }]
    basket.stream = {
      'Chinola Pineapple': {
        query: 'Chinola Pineapple',
        offers: [{
          ...offer(0.7, 31.99),
          storeId: 'balticxl',
          storeName: 'Baltic XL',
          sourceId: 'balticxl',
          title: 'Chinola Pineapple 700 ml',
        }],
        done: true,
        error: null,
      },
    }

    render(<BasketApp />)
    await user.click(screen.getByRole('button', { name: 'Options for Chinola Pineapple' }))

    const onlySize = within(screen.getByRole('group', { name: 'Bottle size for Chinola Pineapple' }))
      .getByRole('button', { name: '700 ml' })
    expect(onlySize.getAttribute('aria-pressed')).toBe('true')
    expect(onlySize.className).toContain('bg-indigo-200 border-indigo-300 text-indigo-900')
    expect(basket.update).not.toHaveBeenCalled()
  })

  it('restores a size set, excludes other sizes and lets chips narrow or clear the set', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'item-1', query: 'Amaro Averna', volumeLs: [0.7, 1], quantity: 2, storeId: 'drinkas' }]
    readyOffers()
    basket.stream['Amaro Averna'].offers.push(
      offer(0.5, 5),
      { ...offer(1, 100), storeId: 'gerimas', storeName: 'Gėrimas.lt', sourceId: 'gerimas' },
    )
    render(<BasketApp />)

    const options = screen.getByRole('button', { name: 'Options for Amaro Averna' })
    expect(options.textContent).toContain('700 ml / 1 L')
    expect(screen.getAllByText('€65.77')).toHaveLength(2)
    await user.click(options)
    const sizes = within(screen.getByRole('group', { name: 'Bottle size for Amaro Averna' }))
    expect(sizes.getByRole('button', { name: '700 ml' }).getAttribute('aria-pressed')).toBe('true')
    expect(sizes.getByRole('button', { name: '1 L' }).getAttribute('aria-pressed')).toBe('true')
    expect(sizes.getByRole('button', { name: '500 ml' }).getAttribute('aria-pressed')).toBe('false')
    expect(options.textContent).toContain('700 ml / 1 L · Drinkas')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Store for Amaro Averna' }), '')
    expect(basket.update.mock.lastCall?.[0](basket.items)).toEqual([
      { id: 'item-1', query: 'Amaro Averna', volumeLs: [0.7, 1], quantity: 2 },
    ])
    await user.click(sizes.getByRole('button', { name: '1 L' }))
    expect(screen.getAllByText('€52.97')).toHaveLength(2)
    expect(options.textContent).not.toContain(' / ')
    await user.click(sizes.getByRole('button', { name: '700 ml' }))
    expect(sizes.getByRole('button', { name: 'Any size' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByText('€14.99')).toHaveLength(2)
  })

  it('retains an unavailable size set and does not substitute other sizes', async () => {
    basket.items = [{ id: 'item-1', query: 'Amaro Averna', volumeLs: [2, 3] }]
    readyOffers()
    render(<BasketApp />)
    expect(screen.getByText('No combination found')).toBeTruthy()
    expect(screen.getByText('Amaro Averna · 2 L / 3 L')).toBeTruthy()
    const options = screen.getByRole('button', { name: 'Options for Amaro Averna' })
    expect(options.textContent).toContain('2 L / 3 L')
    await userEvent.click(options)
    const sizes = within(screen.getByRole('group', { name: 'Bottle size for Amaro Averna' }))
    expect(sizes.getByRole('button', { name: '2 L' }).getAttribute('aria-pressed')).toBe('true')
    expect(sizes.getByRole('button', { name: '3 L' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('No in-stock offers for 2 L / 3 L. Choose another size or Any size.')).toBeTruthy()
    await userEvent.click(sizes.getByRole('button', { name: '1 L' }))
    expect(options.textContent).toContain('1 L / 2 L / 3 L')
    expect(screen.getAllByText('€35.38')).toHaveLength(2)
  })

  it('retains an unavailable saved size without substitution and allows returning to Any size', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'item-1', query: 'Amaro Averna', volumeL: 2 }]
    readyOffers()
    render(<BasketApp />)
    expect(screen.getByText('No combination found')).toBeTruthy()
    expect(screen.queryByText('Cheapest overall')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Options for Amaro Averna' }))
    const sizes = screen.getByRole('group', { name: 'Bottle size for Amaro Averna' })
    expect(within(sizes).getByRole('button', { name: '2 L' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('No in-stock offers for 2 L. Choose another size or Any size.')).toBeTruthy()
    await user.click(within(sizes).getByRole('button', { name: 'Any size' }))
    expect(screen.queryByText('No combination found')).toBeNull()
    expect(screen.getAllByText('€35.38')).toHaveLength(2)
  })

  it('labels partial plans when another item has no offer for its selected size', () => {
    basket.items = [
      { id: 'item-1', query: 'Amaro Averna', volumeL: 1 },
      { id: 'item-2', query: 'Campari', volumeL: 2 },
    ]
    readyOffers()
    basket.stream.Campari = { query: 'Campari', offers: [], done: true, error: null }
    render(<BasketApp />)
    expect(screen.getByText('Partial basket: plans exclude unavailable items listed below.')).toBeTruthy()
    expect(screen.getByText('Campari · 2 L')).toBeTruthy()
  })

  it('shows editable size and store preferences while flexible matching uses the query', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'preferred-item', query: 'Amaro Averna', storeId: 'drinkas', volumeL: 1 }]
    basket.stream = {
      'Amaro Averna': {
        query: 'Amaro Averna',
        offers: [offer(1, 22)],
        done: true,
        error: null,
      },
    }

    render(<BasketApp />)

    const order = screen.getByRole('region', { name: 'Drinkas order' })
    expect(within(order).getByText('Amaro Averna 1L')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Options for Amaro Averna' }))
    const sizes = screen.getByRole('group', { name: 'Bottle size for Amaro Averna' })
    expect(within(sizes).getByRole('button', { name: '1 L' }).getAttribute('aria-pressed')).toBe('true')
    const store = screen.getByRole('combobox', { name: 'Store for Amaro Averna' }) as HTMLSelectElement
    expect(store.value).toBe('drinkas')
    expect([...store.querySelectorAll('option')].map((option) => option.textContent)).toEqual(['Drinkas'])
    expect(store.className).toContain('rounded-full')
    expect(store.className).toContain('h-[26px]')
    expect(store.className).toContain('appearance-none')
    expect(store.className).toContain('bg-white')
    expect(store.className).toContain('border-indigo-300')
    expect(store.className).toContain('text-indigo-900')
    expect(store.className).toContain('hover:border-indigo-400')
    expect(store.className).not.toContain('hover:bg-indigo-50')
    expect(store.parentElement?.querySelector('svg[aria-hidden="true"]')).toBeTruthy()
  })

  it('aligns size and store controls for selected and flexible basket items', async () => {
    const user = userEvent.setup()
    basket.items = [
      { id: 'selected-item', query: 'Amaro Averna', storeId: 'drinkas', volumeL: 1 },
      { id: 'flexible-item', query: 'Amaro & Averna' },
    ]
    readyOffers()
    basket.stream['Amaro & Averna'] = {
      query: 'Amaro & Averna',
      offers: [offer(1, 21)],
      done: true,
      error: null,
    }

    render(<BasketApp />)
    await user.click(screen.getByRole('button', { name: 'Options for Amaro Averna' }))
    await user.click(screen.getByRole('button', { name: 'Options for Amaro & Averna' }))

    const selectedOptions = document.getElementById('options-selected-item')
    const flexibleOptions = document.getElementById('options-flexible-item')
    expect(selectedOptions).toBeTruthy()
    expect(flexibleOptions).toBeTruthy()

    const selectedContents = within(selectedOptions!)
    const flexibleContents = within(flexibleOptions!)
    const selectedRow = selectedContents.getByText('Size:', { exact: true }).parentElement?.parentElement
    const flexibleRow = flexibleContents.getByText('Size:', { exact: true }).parentElement?.parentElement
    expect(selectedRow?.className).toBe(flexibleRow?.className)
    expect(selectedRow?.className).toContain('flex-wrap')
    expect(selectedContents.getByText('Store:', { exact: true }).parentElement?.parentElement).toBe(selectedRow)
    expect(flexibleContents.getByText('Store:', { exact: true }).parentElement?.parentElement).toBe(flexibleRow)
    expect(selectedContents.getByRole('link', { name: 'Search for Amaro Averna' }).parentElement).toBe(selectedRow)
    expect(flexibleContents.getByRole('link', { name: 'Search for Amaro & Averna' }).parentElement).toBe(flexibleRow)
    expect(within(selectedContents.getByRole('table', { name: 'Store offers' }))
      .getByRole('columnheader', { name: 'Store' }).className).toContain('sr-only')
  })

  it('allows changing a preferred store when another store has a matching offer', async () => {
    const user = userEvent.setup()
    basket.items = [{ id: 'preferred-item', query: 'Amaro Averna', storeId: 'drinkas', volumeL: 1 }]
    basket.stream = {
      'Amaro Averna': {
        query: 'Amaro Averna',
        offers: [
          offer(1, 22),
          { ...offer(1, 21), storeId: 'gerimas', storeName: 'Gerimas', title: 'Amaro Averna Original 1L' },
        ],
        done: true,
        error: null,
      },
    }

    render(<BasketApp />)

    expect(within(screen.getByRole('region', { name: 'Drinkas order' })).getByText('Amaro Averna 1L')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Options for Amaro Averna' }))
    const store = screen.getByRole('combobox', { name: 'Store for Amaro Averna' }) as HTMLSelectElement
    expect(store.value).toBe('drinkas')
    expect([...store.querySelectorAll('option')].map((option) => option.value)).toEqual(['', 'drinkas', 'gerimas'])

    await user.selectOptions(store, 'gerimas')

    const order = screen.getByRole('region', { name: 'Gėrimas.lt order' })
    expect(within(order).getByText('Amaro Averna Original 1L')).toBeTruthy()
    expect(screen.queryByText('No combination found')).toBeNull()
  })
})
