import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SearchBox from '@/components/SearchBox'
import type { HistoryEntry } from '@/lib/history'

const history: HistoryEntry[] = [
  { query: 'Campari', lastSearchedAt: '2026-10-21T10:00:00.000Z', count: 1, pinned: true },
  { query: 'Aperol', lastSearchedAt: '2026-10-21T09:00:00.000Z', count: 1, pinned: false },
]

describe('SearchBox', () => {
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
