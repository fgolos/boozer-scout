import { hideKeyword, keywordId, matchesHiddenKeyword, unhideKeyword, type HiddenKeyword } from '@/lib/hiddenKeywords'

const at = (min: number) => new Date(Date.UTC(2026, 9, 21, 10, min))

describe('hiddenKeywords', () => {
  it('builds a stable id scoped to the search it was added under', () => {
    expect(keywordId('Koskenkorva', 'Likeris')).toBe(keywordId(' koskenkorva ', '  LIKERIS '))
    expect(keywordId('Koskenkorva', 'Likeris')).not.toBe(keywordId('Strawberry', 'Likeris'))
  })

  it('adds a keyword once and de-duplicates repeats', () => {
    let list: HiddenKeyword[] = []
    list = hideKeyword(list, 'Koskenkorva', 'Likeris', at(0))
    list = hideKeyword(list, 'Koskenkorva', 'Likeris', at(1))
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ query: 'Koskenkorva', keyword: 'Likeris' })
  })

  it('ignores a blank keyword', () => {
    expect(hideKeyword([], 'Koskenkorva', '   ')).toHaveLength(0)
  })

  it('un-hides a keyword by id', () => {
    let list = hideKeyword([], 'Koskenkorva', 'Likeris', at(0))
    list = unhideKeyword(list, list[0].id)
    expect(list).toHaveLength(0)
  })

  it('matches a title by substring, case/diacritic-insensitive, only for the scoped query', () => {
    const list = hideKeyword([], 'Koskenkorva', 'Likeris', at(0))
    expect(matchesHiddenKeyword(list, 'Koskenkorva', 'Likeris KOSKENKORVA Passionfruit Liqueur 0,5 l')).toBe(true)
    expect(matchesHiddenKeyword(list, 'koskenkorva', 'LIKERIS Koskenkorva')).toBe(true)
    expect(matchesHiddenKeyword(list, 'Strawberry', 'Likeris KOSKENKORVA Passionfruit Liqueur 0,5 l')).toBe(false)
    expect(matchesHiddenKeyword(list, 'Koskenkorva', 'Degtinė KOSKENKORVA, 1 l')).toBe(false)
  })
})
