import {
  BASKET_KEY,
  loadBasket,
  removeBasketItem,
  saveBasket,
  setBasketItem,
  type BasketListItem,
  type ExactBasketSelection,
} from '@/lib/basketList'

const exactCampari: ExactBasketSelection = {
  mode: 'exact',
  identity: { title: 'Campari Bitter 1L', volumeL: 1, packCount: 1, abv: 25 },
  origin: { storeId: 'drinkas', sourceId: 'drinkas' },
}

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
        { id: 'multiple', query: 'Lillet', volumeLs: [0.7, 1], quantity: 2 },
        { id: 'exact', query: 'Campari', selection: exactCampari, quantity: 2 },
      ]
      saveBasket(items)
      const loaded = loadBasket()
      expect(loaded).toEqual([
        { id: 'legacy', query: 'Campari' },
        { id: 'selected', query: 'Amaro Averna', volumeL: 1, quantity: 3 },
        { id: 'any', query: 'Giffard Banane', volumeL: null },
        { id: 'locked', query: 'Bitter', volumeL: 0.7, storeId: 'drinkas' },
        { id: 'multiple', query: 'Lillet', volumeLs: [0.7, 1], quantity: 2 },
        { id: 'exact', query: 'Campari', storeId: 'drinkas', volumeL: 1, quantity: 2 },
      ])
      expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual(loaded)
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

    it('rejects invalid saved size sets and ambiguous single-and-multiple constraints', () => {
      window.localStorage.setItem(BASKET_KEY, JSON.stringify([
        ...[[], [0.7, 0], [1, -1], [1, '0.7'], [null], '0.7', null].map((volumeLs, index) => ({
          id: `invalid-${index}`, query: 'Campari', volumeLs,
        })),
        { id: 'ambiguous', query: 'Campari', volumeL: 2, volumeLs: [0.7, 1] },
        { id: 'valid', query: 'Campari', volumeLs: [0.7, 1] },
      ]))
      expect(loadBasket()).toEqual([{ id: 'valid', query: 'Campari', volumeLs: [0.7, 1] }])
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

    it('rejects malformed exact selections instead of silently treating them as flexible', () => {
      window.localStorage.setItem(BASKET_KEY, JSON.stringify([
        { id: 'bad-title', query: 'Campari', selection: { ...exactCampari, identity: { ...exactCampari.identity, title: '' } } },
        { id: 'bad-size', query: 'Campari', selection: { ...exactCampari, identity: { ...exactCampari.identity, volumeL: 0 } } },
        { id: 'bad-origin', query: 'Campari', selection: { ...exactCampari, origin: { storeId: '', sourceId: 'drinkas' } } },
        { id: 'legacy', query: 'Campari', volumeL: 1, storeId: 'drinkas', quantity: 3 },
      ]))
      expect(loadBasket()).toEqual([
        { id: 'legacy', query: 'Campari', volumeL: 1, storeId: 'drinkas', quantity: 3 },
      ])
    })

    it('keeps already-saved retailer and size filters while migrating old exact identity', () => {
      const entries: BasketListItem[] = [
        {
          id: 'filtered',
          query: 'Campari',
          storeId: 'gerimas',
          volumeLs: [0.7, 1],
          selection: exactCampari,
          quantity: 4,
        },
        {
          id: 'unknown-size',
          query: 'Bitter',
          selection: {
            ...exactCampari,
            identity: { ...exactCampari.identity, volumeL: null },
          },
        },
      ]
      saveBasket(entries)

      const loaded = loadBasket()
      expect(loaded).toEqual([
        { id: 'filtered', query: 'Campari', storeId: 'gerimas', volumeLs: [0.7, 1], quantity: 4 },
        { id: 'unknown-size', query: 'Bitter', storeId: 'drinkas' },
      ])
      expect(JSON.parse(window.localStorage.getItem(BASKET_KEY)!)).toEqual(loaded)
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

  it('adds a size-only constraint and reports repeats as unchanged', () => {
    const result = setBasketItem([], 'Amaro Averna', { volumeL: 0.7 })
    expect(result.change).toBe('added')
    expect(result.items[0]).toEqual({ id: expect.any(String), query: 'Amaro Averna', volumeL: 0.7 })
    expect(setBasketItem(result.items, 'Amaro Averna', { volumeL: 0.7 }))
      .toEqual({ items: result.items, change: 'unchanged' })
  })

  it('replaces legacy exact intent with editable preferences and preserves quantity and item id', () => {
    const existing: BasketListItem[] = [{
      id: 'existing',
      query: 'Campari',
      selection: exactCampari,
      quantity: 3,
    }]
    const result = setBasketItem(existing, 'Campari', { storeId: 'gerimas', volumeL: 0.7 })
    expect(result).toEqual({
      change: 'updated',
      items: [{ id: 'existing', query: 'Campari', storeId: 'gerimas', quantity: 3, volumeL: 0.7 }],
    })
  })

  it('releases the store constraint while preserving size, identity and quantity', () => {
    const items: BasketListItem[] = [
      { id: 'existing', query: 'Amaro Averna', volumeL: 1, storeId: 'drinkas', quantity: 3 },
    ]
    expect(setBasketItem(items, 'Amaro Averna', { volumeL: 1 })).toEqual({
      change: 'updated',
      items: [{ id: 'existing', query: 'Amaro Averna', volumeL: 1, quantity: 3 }],
    })
  })

  it('normalizes size sets and compares them independently of selection order', () => {
    const result = setBasketItem([], 'Campari', { volumeLs: [1, 0.7, 1] })
    expect(result.items[0]).toEqual({ id: expect.any(String), query: 'Campari', volumeLs: [0.7, 1] })
    const repeated = setBasketItem(result.items, 'Campari', { volumeLs: [1, 0.7] })
    expect(repeated.change).toBe('unchanged')
    expect(repeated.items).toBe(result.items)
  })

  it('updates between size sets, single sizes and any size while preserving identity and quantity', () => {
    const initial: BasketListItem[] = [{ id: 'existing', query: 'Campari', storeId: 'drinkas', volumeL: 1, quantity: 3 }]
    const multiple = setBasketItem(initial, 'Campari', { volumeLs: [0.7, 1] })
    expect(multiple.change).toBe('updated')
    expect(multiple.items).toEqual([{ id: 'existing', query: 'Campari', volumeLs: [0.7, 1], quantity: 3 }])
    const single = setBasketItem(multiple.items, 'Campari', { volumeL: 0.7 })
    expect(single.items).toEqual([{ id: 'existing', query: 'Campari', volumeL: 0.7, quantity: 3 }])
    expect(setBasketItem(multiple.items, 'Campari').items).toEqual([{ id: 'existing', query: 'Campari', quantity: 3 }])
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
