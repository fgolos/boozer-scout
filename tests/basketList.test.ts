import { addBasketItem, BASKET_KEY, loadBasket, removeBasketItem, saveBasket, type BasketListItem } from '@/lib/basketList'

describe('addBasketItem', () => {
  it('adds a trimmed query with a generated id', () => {
    const list = addBasketItem([], '  Amaro Averna  ')
    expect(list).toHaveLength(1)
    expect(list[0].query).toBe('Amaro Averna')
    expect(list[0].id).toBeTruthy()
  })

  describe('basket persistence', () => {
    afterEach(() => window.localStorage.removeItem(BASKET_KEY))

    it('loads legacy entries as any size and preserves selected sizes across visits', () => {
      const items: BasketListItem[] = [
        { id: 'legacy', query: 'Campari' },
        { id: 'selected', query: 'Amaro Averna', volumeL: 1, quantity: 3 },
        { id: 'any', query: 'Giffard Banane', volumeL: null },
      ]
      saveBasket(items)
      expect(loadBasket()).toEqual(items)
    })

    it('rejects invalid saved sizes', () => {
      window.localStorage.setItem(BASKET_KEY, JSON.stringify([
        { id: 'string', query: 'Campari', volumeL: '1' },
        { id: 'zero', query: 'Campari', volumeL: 0 },
        { id: 'negative', query: 'Campari', volumeL: -1 },
        { id: 'valid', query: 'Campari', volumeL: 0.7 },
      ]))
      expect(loadBasket()).toEqual([{ id: 'valid', query: 'Campari', volumeL: 0.7 }])
    })

    it('rejects nonpositive, fractional, unsafe and nonnumeric quantities while keeping legacy items', () => {
      window.localStorage.setItem(BASKET_KEY, JSON.stringify([
        ...[0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, '2', null].map((quantity, index) => ({
          id: `invalid-${index}`, query: 'Campari', quantity,
        })),
        { id: 'legacy', query: 'Campari' },
        { id: 'valid', query: 'Amaro Averna', quantity: 2 },
      ]))
      expect(loadBasket()).toEqual([
        { id: 'legacy', query: 'Campari' },
        { id: 'valid', query: 'Amaro Averna', quantity: 2 },
      ])
    })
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
