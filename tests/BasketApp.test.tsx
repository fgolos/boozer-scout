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
  usePrefs: () => [{ city: null }, vi.fn()],
}))

afterEach(cleanup)

beforeEach(() => {
  basket.items = [
    { id: 'item-1', query: 'Amaro Averna' },
    { id: 'item-2', query: 'Amaro & Averna' },
  ]
  basket.stream = {}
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
    expect(screen.getByText('€30.39 each')).toBeTruthy()
    expect(within(screen.getByRole('link', { name: 'Open Drinkas product page (opens in a new tab)' })).getByText('€60.78')).toBeTruthy()
    expect(basket.update.mock.lastCall?.[0](basket.items)).toEqual([
      { id: 'item-1', query: 'Amaro Averna', volumeL: 1, quantity: 2 },
    ])
    await user.click(options)
    const sizes = screen.getByRole('group', { name: 'Bottle size for Amaro Averna' })
    const selected = within(sizes).getByRole('button', { name: '1 L' })
    const table = screen.getByRole('table', { name: 'Store offers' })
    expect(within(table).getByRole('columnheader', { name: 'Total, €' })).toBeTruthy()
    const row = within(table).getByRole('row', { name: /Drinkas/ })
    expect(within(row).getByRole('cell', { name: '60.78' })).toBeTruthy()
    expect(within(row).getByRole('cell', { name: '2×1 L' })).toBeTruthy()
    expect(selected.className).toContain('bg-indigo-600 border-indigo-600 text-white')
    expect(within(sizes).getByRole('button', { name: '700 ml' }).className).toContain('bg-white border-gray-200')
    await user.click(within(sizes).getByRole('button', { name: '700 ml' }))
    expect(screen.getByLabelText('Quantity of Amaro Averna').textContent).toBe('2')
    expect(screen.getAllByText('€52.97')).toHaveLength(2)
    await user.click(decrease)
    expect(screen.getAllByText('€28.98')).toHaveLength(2)
    expect(decrease.hasAttribute('disabled')).toBe(true)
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
    expect(options.textContent).toContain('1 store')
    await user.click(options)
    const sizes = screen.getByRole('group', { name: 'Bottle size for Amaro Averna' })
    expect(within(sizes).getByRole('button', { name: 'Any size' }).getAttribute('aria-pressed')).toBe('true')
    const table = screen.getByRole('table', { name: 'Store offers' })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Store', 'Volume', 'Price, €', '€/L'])
    const storeOffer = within(table).getByRole('row', { name: /Drinkas/ })
    expect(within(storeOffer).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['1 L', '30.39', '30.39'])
    expect(storeOffer.lastElementChild?.className).toContain('font-bold text-gray-900')
    expect(within(storeOffer).getByRole('link', { name: /Drinkas/ }).getAttribute('href')).toBe('https://drinkas.lt/averna-1')
    expect(sizes.parentElement).toBe(screen.getByRole('link', { name: 'Search for Amaro Averna' }).parentElement)

    await user.click(within(sizes).getByRole('button', { name: '700 ml' }))
    expect(within(sizes).getByRole('button', { name: '700 ml' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getAllByText('€28.98')).toHaveLength(2)
    expect(within(table).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['700 ml', '23.99', '34.27'])
    expect(screen.getByRole('link', { name: 'Open Drinkas product page (opens in a new tab)' }).getAttribute('href')).toBe('https://drinkas.lt/averna-0.7')
    expect(basket.update.mock.lastCall?.[0](basket.items)).toEqual([{ id: 'item-1', query: 'Amaro Averna', volumeL: 0.7 }])

    await user.click(within(sizes).getByRole('button', { name: '1 L' }))
    expect(screen.getAllByText('€35.38')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Open Drinkas product page (opens in a new tab)' }).getAttribute('href')).toBe('https://drinkas.lt/averna-1')
    await user.click(within(sizes).getByRole('button', { name: 'Any size' }))
    expect(screen.getAllByText('€35.38')).toHaveLength(2)
    expect(within(sizes).getByRole('button', { name: 'Any size' }).getAttribute('aria-pressed')).toBe('true')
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
})
