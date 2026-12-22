# Boozer migration notes

Maintainer notes for moving Scout's search engine into Boozer
([fgolos/boozer#45](https://github.com/fgolos/boozer/issues/45)). Scout remains the standalone search app until
that migration is accepted. Facts checked on 2026-12-22 for [#20](https://github.com/fgolos/boozer-scout/issues/20).

## What moves

| Area | Modules | Notes |
| --- | --- | --- |
| Orchestration | `lib/search.ts`, `lib/cache.ts` | `searchAll(SOURCES, storeSearchTerm(q), { cache, ttlMs, refresh })` yields one `SourceResult` per source as it completes. |
| Source adapters | `lib/sources/*` (registry in `index.ts`, shared HTTP and proxy in `http.ts`) | 12 registered sources. |
| Matching | `lib/match.ts`, `lib/normalize.ts` | Whole-token name matching; sizes stripped from queries. |
| Ranking | `lib/scoring.ts` | `rankOffers(offers, parseQuery(q), options)`; `RankOptions` carries city, size filter, sort and delivery toggle. |
| Retailer rules | `lib/stores.ts`, `lib/fulfilment.ts` | See [Retailer and fulfilment rules](#retailer-and-fulfilment-rules). |
| Types | `lib/types.ts` | `Offer`, `SourceResult`, `SearchStreamEvent`, store and shipping policies. |
| Health checks | `lib/health/*`, `tests/live/canaries.json`, `tests/live/*.smoke.ts`, `vitest.smoke.config.ts`, `scripts/smoke.mjs` | 36 owner-approved controls; control changes need owner approval. |
| Tests | `tests/{search,sources,match,normalize,scoring,fulfilment,health,smartakcija-proxy}.test.ts`, `tests/fixtures/` | Parser tests run against saved responses. |

None of these import React, Next.js, `components/`, `lib/use*.ts` or browser storage, and they use relative imports
(the `@/` alias appears only in `app/`, `components/` and tests).

**Stays with the Scout UI:** `app/`, `components/`, the `lib/use*.ts` hooks and the localStorage helpers
`lib/history.ts`, `lib/dismissed.ts` and `lib/hiddenKeywords.ts`. `app/api/search/route.ts` is a thin NDJSON adapter
around `searchAll`.

## Runtime and dependencies

- Node.js only, not Edge: `node:https`, `node:async_hooks`, `node:crypto` and `node:fs`.
- Runtime packages: `cheerio` and `socks-proxy-agent`. The engine needs nothing else beyond TypeScript.
- Scout's route is `runtime = 'nodejs'`, `dynamic = 'force-dynamic'`, `maxDuration = 30`, region `arn1` (`vercel.json`).
- Sources run in parallel with a 10 s default timeout; SmartAkcija overrides it to 20 s.

## Environment variables (names only)

| Name | Purpose |
| --- | --- |
| `NORD_SOCKS_USER`, `NORD_SOCKS_PASS` | Residential SOCKS5 service credentials. Unset means every request goes direct. |
| `NORD_SOCKS_HOST` | Proxy `host:port`; defaults to a Swedish NordVPN exit. |
| `CACHE_DIR` | File cache location; defaults to `.cache/search`, or the OS temp dir when `VERCEL` is set. |
| `CACHE_TTL_HOURS` | Cache lifetime, default 12. |

`LAN_DEV_IP` only affects the Next.js dev server.

## Source constraints

- **Proxy routing** (`socks5h`, with a direct retry and a source warning if the proxy fails): Pricelio and Bottlery,
  which are behind Cloudflare and block datacenter IPs; SmartAkcija, which returns 403 to direct Vercel requests;
  Prike, routed defensively. Re-run the health check from the new host, because IP blocking is host-specific.
- **Amber Drinks** needs the neutral User-Agent `price-check/1.0` (#24). Its website prices are parsed as walk-in
  shelf prices.
- **Vynomeka** reads at most 4 × 32 listings and warns when results are truncated. Direct access works from Vercel.
- **SmartAkcija** paces its proxy requests and drops stale offers on cache hits (`isOfferFresh`).
- Bump an adapter's `cacheVersion` when its parsed semantics change (currently set by Baltic XL, Amber Drinks and
  SmartAkcija).

## Cache

`FileCache` implements a small `Cache` interface (`get`, `set`, `clear`):
- One JSON file per key `v{cacheVersion}:{sourceId}:{normalised query}`, with SHA-1 file names, and a 12 h TTL.
- `refresh` skips cache reads but still writes fresh results.
- Empty results that carry a warning are not cached.
- On Vercel the cache is per-instance temp storage, so it is best-effort. A shared cache can replace it behind the
  same interface.

## Search API contract

`GET /api/search?q=<2–100 chars>[&refresh=1]` returns `application/x-ndjson`, `cache-control: no-store`, as these events:
1. `start`: `query` and the source list `[{ id, name }]`.
2. One `source` event per source: a `SourceResult` with `status` `ok` or `error`, `offers`, optional `warning` or
   `error`, `cached`, `fetchedAt` and `durationMs`.
3. `done`.

The route returns 400 for queries under 2 characters. Offers are unranked: ranking, size filters and hidden results
run in the browser.

## Retailer and fulfilment rules

`lib/stores.ts` holds each retailer's `ShippingPolicy`:
- courier `deliveryFee`;
- `freeOver` threshold;
- `minOrder`;
- small-order surcharge, in the field `smallBasket: { under, fee }`;
- `pickup` with `fee`, `minOrder` and city `locations`.

It also records physical-store availability, source links and notes. The pure functions in `lib/fulfilment.ts` read
those policies:

- `shippingFor(offer)`: the courier fee for one offer; ranking uses it and it ignores minimum orders.
- `pickupIn(storeId, city)`: the pickup point in a city; matching ignores accents and case.
- `orderFulfilment(storeId, subtotal, city, channel)`: the cheapest delivery or pickup route for a one-store order.
  - It honours minimum orders, free-delivery thresholds, surcharges and pickup.
  - It assumes €4.99 when a fee is unknown, and returns `null` when no online route accepts the order.
  - It was Basket's `storeFee`, kept with identical semantics for Boozer plan comparisons; no UI uses it now.

## Known coupling and risks

- Ranking currently runs client-side; Boozer must call `rankOffers` server-side.
- The pickup city comes from a browser preference (default Vilnius); Boozer must supply it explicitly.
- `lib/scoring.ts` also exports display helpers (`formatEur`, `priceHeat`, `heatColor`).
- The health runner is a Vitest configuration, not a standalone CLI.
- Retailer fees and pickup points are curated by hand in `lib/stores.ts` and can go stale.
- The cache is per-instance on serverless.
- Proxy access depends on one paid account.

## Post-change live baseline (2026-12-22)

After Basket retirement (#20), `npm run smoke` was run from a residential connection without proxy variables.
- **Result:** `PASS`, exit 0; 12/12 sources and 36/36 controls passed, with no catalogue issues and 39.0 s wall time.
- **Comparison with the pre-change run on `203850d`:** every control matched the same identity, title, volume, URL,
  price and stock state, and showed the same warnings and extraction counts.
- **Time per source:** the summed time of its three controls was 23.7 s for SmartAkcija (paced requests), 5.8 s for
  Rimi, 5.0 s for Anereta, 4.0 s for Bottlery, and 0.8–3.8 s for each of the others.

Compare future Boozer runs by control ID (`1.1`–`12.3`) and identity, not by price.
