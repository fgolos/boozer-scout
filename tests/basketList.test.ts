import { addBasketItem, removeBasketItem, type BasketListItem } from '@/lib/basketList'

describe('addBasketItem', () => {
  it('adds a trimmed query with a generated id', () => {
    const list = addBasketItem([], '  Amaro Averna  ')
    expect(list).toHaveLength(1)
    expect(list[0].query).toBe('Amaro Averna')
    expect(list[0].id).toBeTruthy()
  })

  it('ignores blank or too-short input', () => {
    expect(addBasketItem([], '')).toEqual([])
    expect(addBasketItem([], 'a')).toEqual([])
  })

  it('is a case-insensitive no-op for a query already in the basket', () => {
    const list = addBasketItem([], 'Amaro Averna')
    const next = addBasketItem(list, 'AMARO AVERNA')
    expect(next).toBe(list) // same reference: no-op, not just equal content
    expect(next).toHaveLength(1)
  })
})

describe('removeBasketItem', () => {
  it('removes by id and leaves the rest untouched', () => {
    let list: BasketListItem[] = []
    list = addBasketItem(list, 'Amaro Averna')
    list = addBasketItem(list, 'Giffard Banane')
    const [first] = list
    const next = removeBasketItem(list, first.id)
    expect(next).toHaveLength(1)
    expect(next[0].query).toBe('Giffard Banane')
  })
})
