import { parseQuery, storeSearchTerm } from '@/lib/match'
import { SOURCES } from '@/lib/sources'
import { toOffers, warningOf } from '@/lib/sources/http'
import { DEFAULT_RANK_OPTIONS, rankOffers } from '@/lib/scoring'

// Hits the real stores. Run with `npm run smoke` (optionally SMOKE_QUERY="lillet blanc").
const query = process.env.SMOKE_QUERY ?? 'campari'

describe.each(SOURCES.map((s) => [s.id, s] as const))('live: %s', (_id, source) => {
  it(`returns offers for "${query}"`, async () => {
    const result = await source.search(storeSearchTerm(query), AbortSignal.timeout(20_000))
    const offers = toOffers(result)
    const warning = warningOf(result)
    if (warning) console.warn(`${source.id}: ${warning}`)
    const ranked = rankOffers(offers, parseQuery(query), DEFAULT_RANK_OPTIONS)
    console.log(
      `${source.id}: ${offers.length} raw, ${ranked.exact.length} exact\n` +
        ranked.exact.slice(0, 4).map((o) => `   ${o.storeName} | ${o.title} | €${o.price} | ${o.volumeL} L | ${o.channel}`).join('\n'),
    )
    expect(Array.isArray(offers)).toBe(true)
  })
})
