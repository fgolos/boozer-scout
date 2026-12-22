import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SearchBox from '@/components/SearchBox'
import type { HistoryEntry } from '@/lib/history'

const history: HistoryEntry[] = [
  { query: 'Campari', lastSearchedAt: '2026-10-21T10:00:00.000Z', count: 1, pinned: true },
  { query: 'Aperol', lastSearchedAt: '2026-10-21T09:00:00.000Z', count: 1, pinned: false },
]

afterEach(cleanup)

describe('SearchBox', () => {
  it('keeps suggestions closed on autofocus and when refocusing an unchanged recent search', async () => {
    const user = userEvent.setup()
    const recent = [
      { ...history[0], query: 'Koskenkorva' },
      { ...history[1], query: 'Koskenkorva Vodka' },
    ]
    render(<SearchBox initialValue="Koskenkorva" history={recent} busy={false} onSearch={() => {}} />)
    const input = screen.getByRole('combobox')

    expect(document.activeElement).toBe(input)
    expect(screen.queryByRole('listbox')).toBeNull()
    await user.tab()
    await user.click(input)
    expect(screen.queryByRole('listbox')).toBeNull()

    await user.keyboard('{Backspace}')
    expect(screen.getByRole('option', { name: /Koskenkorva Vodka/ })).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  // Driven synchronously (DOM focus/blur and change events) so the fake clock alone decides when
  // the delayed close runs; user-event's internal waits do not advance Vitest's fake timers.
  describe('delayed close on blur', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    const recent = [
      { ...history[0], query: 'Koskenkorva' },
      { ...history[1], query: 'Koskenkorva Vodka' },
    ]

    it('does not let an earlier blur close suggestions reopened after refocusing', () => {
      render(<SearchBox initialValue="Koskenkorva" history={recent} busy={false} onSearch={() => {}} />)
      const input = screen.getByRole('combobox') as HTMLInputElement

      act(() => input.blur())
      act(() => input.focus())
      fireEvent.change(input, { target: { value: 'Koskenkorv' } })
      expect(screen.getByRole('option', { name: /Koskenkorva Vodka/ })).toBeTruthy()

      act(() => vi.advanceTimersByTime(1_000))
      expect(screen.getByRole('option', { name: /Koskenkorva Vodka/ })).toBeTruthy()
    })

    it('closes suggestions after a genuine blur and leaves no pending timer after unmount', () => {
      const { unmount } = render(<SearchBox initialValue="" history={recent} busy={false} onSearch={() => {}} />)
      const input = screen.getByRole('combobox') as HTMLInputElement
      fireEvent.change(input, { target: { value: 'kos' } })
      expect(screen.getByRole('listbox')).toBeTruthy()

      act(() => input.blur())
      act(() => vi.advanceTimersByTime(1_000))
      expect(screen.queryByRole('listbox')).toBeNull()

      act(() => input.focus())
      act(() => input.blur())
      unmount()
      // jsdom queues zero-delay selection timers on focus/blur; only a leaked close timer would remain.
      act(() => vi.advanceTimersByTime(0))
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  it('opens suggestions with ArrowDown and keeps them closed after submitting and refocusing', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    render(<SearchBox initialValue="cam" history={history} busy={false} onSearch={onSearch} />)
    const input = screen.getByRole('combobox')

    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('option', { name: /Campari/ }).getAttribute('aria-selected')).toBe('true')
    await user.keyboard('{Enter}')
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('Campari')
    expect(screen.queryByRole('listbox')).toBeNull()
    await user.tab()
    await user.click(input)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('closes suggestions on outside focus and does not reopen them merely on focus', async () => {
    const user = userEvent.setup()
    render(<SearchBox initialValue="" history={history} busy={false} onSearch={() => {}} />)
    const input = screen.getByRole('combobox')
    await user.type(input, 'cam')
    expect(screen.getByRole('listbox')).toBeTruthy()
    await user.click(document.body)
    await vi.waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    await user.click(input)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('clears text without submitting and keeps the input focused for a replacement search', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    render(<SearchBox initialValue="cam" history={history} busy={false} onSearch={onSearch} />)
    const input = screen.getByRole('combobox') as HTMLInputElement
    await user.click(input)
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('listbox')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Clear search text' }))

    expect(input.value).toBe('')
    expect(document.activeElement).toBe(input)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Clear search text' })).toBeNull()
    expect((screen.getByRole('button', { name: 'Find' }) as HTMLButtonElement).disabled).toBe(true)
    await user.keyboard('{Enter}')
    expect(onSearch).not.toHaveBeenCalled()

    await user.type(input, 'Aperol')
    expect(screen.getByRole('button', { name: 'Clear search text' })).toBeTruthy()
    await user.keyboard('{Enter}')
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('Aperol')
  })

  it('can clear a single character using the keyboard while a search is busy', async () => {
    const user = userEvent.setup()
    const onSearch = vi.fn()
    render(<SearchBox initialValue="a" history={history} busy onSearch={onSearch} />)

    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Clear search text' }))
    await user.keyboard('{Enter}')

    expect(document.activeElement).toBe(screen.getByRole('combobox'))
    expect(screen.queryByRole('button', { name: 'Clear search text' })).toBeNull()
    expect(onSearch).not.toHaveBeenCalled()
  })

  it('does not show duplicate history suggestions for an empty query', async () => {
    const user = userEvent.setup()
    render(<SearchBox initialValue="" history={history} busy={false} onSearch={() => {}} />)

    expect(screen.queryByRole('listbox')).toBeNull()

    await user.type(screen.getByRole('combobox'), 'cam')

    expect(screen.queryByRole('listbox')).not.toBeNull()
    expect(screen.queryByRole('option', { name: /Campari/ })).not.toBeNull()
    expect(screen.queryByRole('option', { name: /Aperol/ })).toBeNull()
  })
})
