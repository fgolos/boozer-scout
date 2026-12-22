import { parseQuery, storeSearchTerm } from '@/lib/match'
import { SOURCES } from '@/lib/sources'
import { toOffers, warningOf } from '@/lib/sources/http'
import { DEFAULT_RANK_OPTIONS, rankOffers } from '@/lib/scoring'

// Ad-hoc exploration against the real stores: `SMOKE_QUERY="lillet blanc" npm run smoke` (optionally with
// `-- --source <id>`). Without SMOKE_QUERY, `npm run smoke` runs the approved control checks in health.smoke.ts.
const query = process.env.SMOKE_QUERY
const sources = SOURCES.filter((s) => !process.env.SMOKE_SOURCE || s.id === process.env.SMOKE_SOURCE)

describe.skipIf(!query).each(sources.map((s) => [s.id, s] as const))('live: %s', (_id, source) => {
  it(`returns offers for "${query}"`, async () => {
    const result = await source.search(storeSearchTerm(query!), AbortSignal.timeout(20_000))
    const offers = toOffers(result)
    const warning = warningOf(result)
    if (warning) console.warn(`${source.id}: ${warning}`)
    const ranked = rankOffers(offers, parseQuery(query!), DEFAULT_RANK_OPTIONS)
    console.log(
      `${source.id}: ${offers.length} raw, ${ranked.exact.length} exact\n` +
        ranked.exact.slice(0, 4).map((o) => `   ${o.storeName} | ${o.title} | �${o.price} | ${o.volumeL} L | ${o.channel}`).join('\n'),
    )
    expect(Array.isArray(offers)).toBe(true)
  })
})