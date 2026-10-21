import { HISTORY_LIMIT, recordBest, recordSearch, removeEntry, sortHistory, suggest, togglePin, type HistoryEntry } from '@/lib/history'

const at = (min: number) => new Date(Date.UTC(2026, 9, 21, 10, min))

describe('history', () => {
  it('records new searches at the top and bumps repeats case-insensitively', () => {
    let list: HistoryEntry[] = []
    list = recordSearch(list, 'Campari', at(0))
    list = recordSearch(list, 'Lillet', at(1))
    list = recordSearch(list, ' campari ', at(2))
    expect(list.map((e) => [e.query, e.count])).toEqual([
      ['campari', 2],
      ['Lillet', 1],
    ])
  })

  it('keeps pins and best results across repeats', () => {
    let list = recordSearch([], 'Campari', at(0))
    list = togglePin(list, 'campari')
    list = recordBest(list, 'Campari', { storeName: 'Drinkas', perL: 23.99, price: 23.99, volumeL: 1 })
    list = recordSearch(list, 'Campari', at(5))
    expect(list[0]).toMatchObject({ pinned: true, best: { storeName: 'Drinkas' } })
  })

  it('sorts pinned first and suggests by substring', () => {
    let list = recordSearch([], 'Campari', at(0))
    list = recordSearch(list, 'Aperol', at(1))
    list = togglePin(list, 'Campari')
    expect(sortHistory(list).map((e) => e.query)).toEqual(['Campari', 'Aperol'])
    expect(suggest(list, 'per').map((e) => e.query)).toEqual(['Aperol'])
    expect(suggest(list, 'Aperol')).toEqual([])
    expect(removeEntry(list, 'APEROL').map((e) => e.query)).toEqual(['Campari'])
  })

  it('caps unpinned entries but never drops pinned ones', () => {
    let list = togglePin(recordSearch([], 'keep', at(0)), 'keep')
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) list = recordSearch(list, `q${i}`, at(i + 1))
    expect(list).toHaveLength(HISTORY_LIMIT)
    expect(list.some((e) => e.query === 'keep')).toBe(true)
  })
})
