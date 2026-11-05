import { BASKET_KEY, loadBasket, removeBasketItem, saveBasket, setBasketItem, type BasketListItem } from '@/lib/basketList'

describe('setBasketItem', () => {
  it('adds a trimmed query with a generated id', () => {
    const { items: list, change } = setBasketItem([], '  Amaro Averna  ')
    expect(change).toBe('added')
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
        { id: 'locked', query: 'Bitter', volumeL: 0.7, storeId: 'drinkas' },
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
    expect(setBasketItem([], '')).toEqual({ items: [], change: 'unchanged' })
    expect(setBasketItem([], 'a')).toEqual({ items: [], change: 'unchanged' })
  })

  it('is a no-op when an existing query already has no constraints', () => {
    const { items } = setBasketItem([], 'Amaro Averna')
    const result = setBasketItem(items, 'AMARO AVERNA')
    expect(result.change).toBe('unchanged')
    expect(result.items).toBe(items)
    expect(result.items).toHaveLength(1)
  })

  it('adds a new query with the selected store and size', () => {
    const result = setBasketItem([], 'Amaro Averna', { storeId: 'drinkas', volumeL: 1 })
    expect(result.change).toBe('added')
    expect(result.items[0]).toMatchObject({ query: 'Amaro Averna', storeId: 'drinkas', volumeL: 1 })
  })

  it('reports an unchanged result when the store and size constraints already match', () => {
    const { items } = setBasketItem([], 'Amaro Averna', { storeId: 'drinkas', volumeL: 1 })
    const result = setBasketItem(items, 'Amaro Averna', { storeId: 'drinkas', volumeL: 1 })
    expect(result.change).toBe('unchanged')
    expect(result.items).toBe(items)
  })

  it('updates different store and size constraints without changing item identity or quantity', () => {
    const { items } = setBasketItem([], 'Amaro Averna', { storeId: 'drinkas', volumeL: 1 })
    items[0].quantity = 3
    const result = setBasketItem(items, 'Amaro Averna', { storeId: 'gerimas', volumeL: 0.7 })
    expect(result.change).toBe('updated')
    expect(result.items).toEqual([{ ...items[0], storeId: 'gerimas', volumeL: 0.7 }])
    expect(result.items[0].id).toBe(items[0].id)
    expect(result.items[0].quantity).toBe(3)
  })

  it('removes store and size constraints when adding an existing item unrestricted', () => {
    const { items } = setBasketItem([], 'Amaro Averna', { storeId: 'drinkas', volumeL: 1 })
    items[0].quantity = 2
    const result = setBasketItem(items, 'Amaro Averna')
    expect(result.change).toBe('updated')
    expect(result.items[0]).toEqual({ id: items[0].id, query: 'Amaro Averna', quantity: 2 })
  })

  it('treats a null size as the same as an unset size for an unrestricted item', () => {
    const items: BasketListItem[] = [{ id: 'existing', query: 'Amaro Averna', volumeL: null }]
    const result = setBasketItem(items, 'Amaro Averna')
    expect(result.change).toBe('unchanged')
    expect(result.items).toBe(items)
  })
})

describe('removeBasketItem', () => {
  it('removes by id and leaves the rest untouched', () => {
    let list: BasketListItem[] = []
    list = setBasketItem(list, 'Amaro Averna').items
    list = setBasketItem(list, 'Giffard Banane').items
    const [first] = list
    const next = removeBasketItem(list, first.id)
    expect(next).toHaveLength(1)
    expect(next[0].query).toBe('Giffard Banane')
  })
})
