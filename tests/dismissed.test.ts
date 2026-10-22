import { dismiss, dismissedId, restore, type DismissedEntry } from '@/lib/dismissed'

const at = (min: number) => new Date(Date.UTC(2026, 9, 21, 10, min))

describe('dismissed', () => {
  it('builds a stable id from query + store + normalized title, ignoring price/volume drift', () => {
    expect(dismissedId('Koskenkorva', 'drinkas', 'Koskenkorva Mojito Lime&Mint 0,5l')).toBe(
      dismissedId('  koskenkorva ', 'drinkas', '  KOSKENKORVA   mojito lime&mint 0,5L '),
    )
    expect(dismissedId('Koskenkorva', 'drinkas', 'Koskenkorva Mojito')).not.toBe(
      dismissedId('Koskenkorva', 'rimi', 'Koskenkorva Mojito'),
    )
  })

  it('scopes dismissal to the search it happened under — a different query is unaffected', () => {
    expect(dismissedId('Koskenkorva', 'drinkas', 'Koskenkorva Mojito')).not.toBe(
      dismissedId('Strawberry', 'drinkas', 'Koskenkorva Mojito'),
    )
  })

  it('dismisses an item once and de-duplicates repeats', () => {
    let list: DismissedEntry[] = []
    list = dismiss(list, 'Koskenkorva', 'drinkas', 'Drinkas', 'Koskenkorva Mojito Lime&Mint', at(0))
    list = dismiss(list, 'Koskenkorva', 'drinkas', 'Drinkas', 'Koskenkorva Mojito Lime&Mint', at(1))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      query: 'Koskenkorva',
      storeId: 'drinkas',
      storeName: 'Drinkas',
      title: 'Koskenkorva Mojito Lime&Mint',
    })
  })

  it('restores (un-dismisses) by id', () => {
    let list = dismiss([], 'Koskenkorva', 'drinkas', 'Drinkas', 'Koskenkorva Mojito Lime&Mint', at(0))
    const id = list[0].id
    list = restore(list, id)
    expect(list).toHaveLength(0)
  })
})
