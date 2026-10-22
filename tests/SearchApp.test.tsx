import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SearchApp from '@/components/SearchApp'
import { dismiss, DISMISSED_KEY } from '@/lib/dismissed'
import { hideKeyword, HIDDEN_KEYWORDS_KEY } from '@/lib/hiddenKeywords'
import type { Offer } from '@/lib/types'
import { useSearchStream } from '@/lib/useSearchStream'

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

function stream(offers: Offer[]) {
  vi.mocked(useSearchStream).mockReturnValue({
    query: search.query, sources: [], offers, done: true, error: null,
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
  search.query = 'Campari'
  stream([bottle, spritz])
})

afterEach(cleanup)

describe('Hidden results', () => {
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
  it('keeps volume beside the price without volume, strength, or source chips', () => {
    stream([{ ...bottle, sourceId: 'pricelio' }])
    const { container } = renderSearch()
    const card = container.querySelector('article')!

    expect(within(card).getByText('/ 1 L')).toBeTruthy()
    expect(within(card).queryByText('1 L')).toBeNull()
    expect(within(card).queryByText('25%')).toBeNull()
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
