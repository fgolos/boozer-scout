import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SearchApp from '@/components/SearchApp'
import { dismiss, DISMISSED_KEY } from '@/lib/dismissed'
import { hideKeyword, HIDDEN_KEYWORDS_KEY } from '@/lib/hiddenKeywords'
import type { Offer } from '@/lib/types'
import { useSearchStream } from '@/lib/useSearchStream'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams('q=Campari'),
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

function stream(offers: Offer[]) {
  vi.mocked(useSearchStream).mockReturnValue({
    query: 'Campari', sources: [], offers, done: true, error: null,
  })
}

function seedHidden(query = 'Campari') {
  window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(
    dismiss([], query, spritz.storeId, spritz.storeName, spritz.title),
  ))
  window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(hideKeyword([], query, 'Soda')))
}

function renderSearch() {
  const result = render(<SearchApp />)
  act(() => window.dispatchEvent(new Event('storage')))
  return result
}

beforeEach(() => {
  window.localStorage.clear()
  stream([bottle, spritz])
})

afterEach(cleanup)

describe('Other & hidden results', () => {
  it('combines automatic offers and saved exclusions with separate counts and groups', async () => {
    seedHidden()
    stream([bottle, spritz, { ...spritz, title: 'Campari Mini 0.05L', volumeL: 0.05, price: 2 }])
    const { container } = renderSearch()

    expect(container.querySelectorAll('details')).toHaveLength(1)
    const details = container.querySelector('details')!
    expect(details.open).toBe(false)
    const summary = screen.getByText(/Other & hidden results/, { selector: 'summary' })
    expect(summary.textContent).toContain('1 automatic · 1 hidden items · 1 keyword rules')
    await userEvent.click(summary)

    expect(within(screen.getByRole('region', { name: 'Automatically set aside' })).getByText('variant (mini)')).toBeTruthy()
    const hidden = screen.getByRole('region', { name: 'Hidden by you' })
    expect(within(hidden).getAllByRole('button', { name: 'Restore' })).toHaveLength(2)
    expect(within(hidden).getByText(/keyword rule can hide multiple products/)).toBeTruthy()
  })

  it('opens automatically when only automatic offers remain', () => {
    stream([spritz])
    const { container } = renderSearch()
    expect(container.querySelector('details')?.open).toBe(true)
    expect(screen.getByRole('region', { name: 'Automatically set aside' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Hidden by you' })).toBeNull()
  })

  it('opens hidden-only results and restores into automatic classification, not main results', async () => {
    seedHidden()
    stream([spritz])
    const { container } = renderSearch()
    expect(container.querySelector('details')?.open).toBe(true)
    expect(screen.getByText(/You have hidden items or keywords/)).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Automatically set aside' })).toBeNull()

    const item = screen.getByText(`Drinkas · ${spritz.title}`).closest('li')!
    await userEvent.click(within(item).getByRole('button', { name: 'Restore' }))
    expect(within(screen.getByRole('region', { name: 'Automatically set aside' })).getByText('variant (spritz)')).toBeTruthy()
    expect(JSON.parse(window.localStorage.getItem(DISMISSED_KEY)!)).toEqual([])

    await userEvent.click(within(screen.getByRole('region', { name: 'Hidden by you' })).getByRole('button', { name: 'Restore' }))
    expect(screen.queryByRole('region', { name: 'Hidden by you' })).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(HIDDEN_KEYWORDS_KEY)!)).toEqual([])
  })

  it('can hide and undo an automatic offer in the merged area', async () => {
    stream([spritz])
    renderSearch()
    await userEvent.click(within(screen.getByRole('region', { name: 'Automatically set aside' })).getByRole('button', { name: 'Hide this result' }))
    expect(screen.queryByRole('region', { name: 'Automatically set aside' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Hidden by you' })).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(screen.getByRole('region', { name: 'Automatically set aside' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Hidden by you' })).toBeNull()
  })

  it('omits the area when there are no automatic offers or exclusions for this query', () => {
    seedHidden('Aperol')
    stream([bottle])
    const { container } = renderSearch()
    expect(container.querySelector('details')).toBeNull()
    expect(screen.getByRole('button', { name: 'Hide this result' })).toBeTruthy()
  })

  it('counts current keyword matches without double-counting overlap, duplicates or dismissed items', async () => {
    seedHidden()
    const rules = hideKeyword(hideKeyword(hideKeyword([], 'Campari', 'Spritz'), 'Campari', '0.175'), 'Aperol', 'Bitter')
    window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(hideKeyword(rules, 'Campari', 'Missing')))
    const otherStore = { ...spritz, storeId: 'gerimas', storeName: 'Gerimas' }
    stream([bottle, spritz, otherStore, { ...otherStore, sourceId: 'pricelio' }, { ...spritz, title: 'Other Spritz 0.175L' }])
    const { rerender } = renderSearch()

    const summary = screen.getByText(/Other & hidden results/, { selector: 'summary' })
    expect(summary.textContent).toContain('3 keyword rules hiding 1 item')
    await userEvent.click(summary)
    expect(screen.getByText('Keyword · “Spritz” · 1 item hidden')).toBeTruthy()
    expect(screen.getByText('Keyword · “0.175” · 1 item hidden')).toBeTruthy()
    expect(screen.getByText('Keyword · “Missing” · 0 items hidden')).toBeTruthy()

    stream([bottle, spritz, otherStore, { ...spritz, storeId: 'rimi', price: 4 }])
    rerender(<SearchApp />)
    expect(summary.textContent).toContain('3 keyword rules hiding 2 items')
    expect(screen.getByText('Keyword · “Spritz” · 2 items hidden')).toBeTruthy()

    const row = screen.getByText('Keyword · “Spritz” · 2 items hidden').closest('li')!
    await userEvent.click(within(row).getByRole('button', { name: 'Restore' }))
    expect(summary.textContent).toContain('2 keyword rules hiding 2 items')
    expect(screen.getByText('Keyword · “0.175” · 2 items hidden')).toBeTruthy()
  })

  it('updates keyword counts when the size filter changes', async () => {
    window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(hideKeyword([], 'Campari', 'Spritz')))
    stream([
      bottle,
      { ...bottle, title: 'Campari Bitter 0.7L', volumeL: 0.7, price: 15 },
      { ...spritz, title: 'Campari Spritz 0.7L', volumeL: 0.7, price: 10 },
    ])
    renderSearch()
    const summary = screen.getByText(/Other & hidden results/, { selector: 'summary' })
    expect(summary.textContent).toContain('keyword rules hiding 1 item')
    await userEvent.click(within(screen.getByRole('group', { name: 'Size' })).getByRole('button', { name: '1 L' }))
    expect(summary.textContent).toContain('keyword rules hiding 0 items')
    await userEvent.click(summary)
    expect(screen.getByText('Keyword · “Spritz” · 0 items hidden')).toBeTruthy()
  })
})
