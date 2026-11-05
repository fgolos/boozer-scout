import { cleanup, render, screen } from '@testing-library/react'
import BasketApp from '@/components/BasketApp'

const basket = vi.hoisted(() => ({
  items: [
    { id: 'item-1', query: 'Amaro Averna' },
    { id: 'item-2', query: 'Amaro & Averna' },
  ],
}))

vi.mock('@/lib/useBasketList', () => ({
  useBasketList: () => [basket.items, vi.fn()],
}))
vi.mock('@/lib/useBasketStream', () => ({ useBasketStream: () => ({}) }))
vi.mock('@/lib/usePrefs', () => ({
  CITIES: ['Vilnius'],
  usePrefs: () => [{ city: null }, vi.fn()],
}))

afterEach(cleanup)

describe('BasketApp', () => {
  it('links each basket item to its encoded search query in the current tab', () => {
    render(<BasketApp />)

    const averna = screen.getByRole('link', { name: 'Amaro Averna' })
    expect(averna.getAttribute('href')).toBe('/?q=Amaro%20Averna')
    expect(averna.hasAttribute('target')).toBe(false)

    const specialCharacters = screen.getByRole('link', { name: 'Amaro & Averna' })
    expect(specialCharacters.getAttribute('href')).toBe('/?q=Amaro%20%26%20Averna')
    expect(specialCharacters.hasAttribute('target')).toBe(false)
  })
})
