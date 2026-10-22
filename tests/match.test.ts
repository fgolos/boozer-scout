import { matchOffer, parseQuery, storeSearchTerm } from '@/lib/match'

describe('parseQuery', () => {
  it('extracts size from the query', () => {
    const q = parseQuery('Koskenkorva 1L')
    expect(q.tokens).toEqual(['koskenkorva'])
    expect(q.size).toEqual({ volumeL: 1, packCount: 1 })
  })
})

describe('storeSearchTerm', () => {
  it('drops sizes but keeps the name', () => {
    expect(storeSearchTerm('Koskenkorva 1L')).toBe('Koskenkorva')
    expect(storeSearchTerm('Schweppes tonic 6x0,33 l')).toBe('Schweppes tonic')
    expect(storeSearchTerm('Lillet Blanc')).toBe('Lillet Blanc')
  })
})

describe('matchOffer', () => {
  const campari = parseQuery('Campari')

  it('matches exact product names, even glued to punctuation', () => {
    expect(matchOffer(campari, 'Kartaus sk.spirit.gėr.CAMPARI, 25 %, 0,7 l', 0.7)?.kind).toBe('exact')
    expect(matchOffer(campari, 'CAMPARI Bitter 1L (25%)', 1)?.kind).toBe('exact')
  })

  it('drops unrelated products', () => {
    expect(matchOffer(campari, 'CYNAR Artischocken (16.5%) 0.7L', 0.7)).toBeNull()
  })

  it('flags variants as related', () => {
    expect(matchOffer(campari, 'Likeris Campari Bitter Mini', null)).toMatchObject({ kind: 'related' })
    expect(matchOffer(campari, 'Campari Spritz 0,175 l skardinė', 0.175)).toMatchObject({ kind: 'related' })
    expect(matchOffer(campari, 'Campari Soda 10% Vol. 5x0,098l', 0.098, 5)).toMatchObject({ kind: 'related' })
  })

  it('flags mixed-drink variants (e.g. mojito) as related, not exact', () => {
    expect(matchOffer(parseQuery('Koskenkorva'), 'KOSKENKORVA MOJITO LIME&MINT, 15%, 0,5 l', 0.5)).toMatchObject({
      kind: 'related',
      reason: 'variant (mojito)',
    })
  })

  it.each([
    ['Koskenkorva ESPRESSO Flavoured Liqueur 21% Vol. 0,5l', 0.5],
    ['Koskenkorva GINGER Flavoured Liqueur 21% Vol. 0,5l', 0.5],
    ['Koskenkorva Vodka BLUEBERRY JUNIPER Flavoured 37,5% Vol. 1l', 1],
    ['Koskenkorva Vodka SAUNA BARREL Flavoured 37,5% Vol. 1l', 1],
    ['Koskenkorva Vodka LEMON LIME YARROW Flavoured 37,5% Vol. 1l', 1],
    ['Koskenkorva Vodka LINGONBERRY SPRUCE Flavoured 37,5% Vol. 1l', 1],
  ])('keeps the observed flavoured offer in main matches: %s', (title, volumeL) => {
    expect(matchOffer(parseQuery('Koskenkorva'), title, volumeL)).toEqual({ score: 1, kind: 'exact' })
  })

  it('does not set aside either spelling of flavored, but still applies size and variant rules', () => {
    expect(matchOffer(parseQuery('Koskenkorva'), 'Koskenkorva Flavored Vodka 1L', 1)?.kind).toBe('exact')
    expect(matchOffer(parseQuery('Koskenkorva 1L'), 'Koskenkorva Flavoured Liqueur 0.5L', 0.5)).toMatchObject({
      kind: 'related', reason: 'different size',
    })
    expect(matchOffer(parseQuery('Koskenkorva'), 'Koskenkorva Flavoured Mojito 0.5L', 0.5)).toMatchObject({
      kind: 'related', reason: 'variant (mojito)',
    })
  })

  it('does not flag a variant the user asked for', () => {
    expect(matchOffer(parseQuery('Campari Spritz'), 'Campari Spritz 0,175 l', 0.175)?.kind).toBe('exact')
  })

  it('marks partial multi-word matches and other sizes as related', () => {
    expect(matchOffer(parseQuery('Lillet Blanc'), 'Lillet Rosé 0.75L', 0.75)).toMatchObject({ kind: 'related' })
    expect(matchOffer(parseQuery('Koskenkorva 1L'), 'Koskenkorva Vodka 0,5 l', 0.5)).toMatchObject({
      kind: 'related',
      reason: 'different size',
    })
    expect(matchOffer(parseQuery('Koskenkorva 1L'), 'Koskenkorva Vodka 1 l', 1)?.kind).toBe('exact')
  })

  it('ignores diacritics and case', () => {
    expect(matchOffer(parseQuery('gerimas'), 'GĖRIMAS gaivus 1l', 1)?.kind).toBe('exact')
  })
})
