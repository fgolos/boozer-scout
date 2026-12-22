# 🔎 Boozer Scout

Find the cheapest place in Lithuania to buy a bottle of booze or a mixer — online shops **and** the big
chains' shelf prices — ranked by **€ per litre**, with delivery costs available
as an optional comparison.

Type a product (`Campari`, `Koskenkorva 1L`, `Lillet Blanc`, `Fever-Tree tonic`…) and Boozer Scout asks every
source in parallel, streams results back as they arrive and tells you where it's cheapest.

## Product dashboard

See [PRODUCT-ROADMAP.md](./PRODUCT-ROADMAP.md) for product direction, priorities, and links
to Phase 1 GitHub issues. Issues own execution status, acceptance criteria, and task
decisions; later proposals remain in the roadmap. Work on one issue per dedicated chat.

## Features

- **One search, many stores** — 12 sources queried in parallel, results stream in live with per-source status.
- **Fair comparison** — normalises bottle sizes and multipacks, ranks offers by €/L or €/bottle across
  purchase channels; optionally include delivery costs, and see
  free-delivery order thresholds (not the amount left to add), minimum orders and small-basket fees.
- **Best picks** — a "Best value" hero card plus "Cheapest bottle" (full-size) at a glance; €/L heat bars on
  every offer. Cards pair the prominent €/L comparison with a clearly readable bottle or pack price and
  its volume, and show discounts without repeating product details.
  Seller names and thumbnails open the same destination in a new tab: the product page when available,
  labelled "search" for retailer search results or "website" for a homepage fallback. Sellers without any
  destination remain plain text, without a link icon.
- **Name matching** — every normalized name token must occur as a whole token in the offer title,
  in any order, ignoring case and accents. No partial-name fallback or automatic variant-keyword list.
  Translations are not inferred: `Koskenkorva Vodka` excludes `Degtinė KOSKENKORVA`; use `Koskenkorva`
  for a broader search. Sizes in queries are stripped before searching and do not restrict results.
  All matching sizes, including minis, stay in the main list; use size chips to narrow them explicitly.
- **Hide unwanted results** — hide a store's result with ×, or click a title word to hide matching titles.
  Hover over a title word to preview how many current results it will hide, including results beyond "Show all".
  These browser-saved, per-search exclusions appear in **Hidden results**, always visible when exclusions exist.
  Each keyword shows how many current offers it hides after matching, deduplication and size filtering,
  excluding individually hidden items. Counts update as results arrive. Rules with no current matches
  appear after matching rules and remain saved until explicitly restored.
  Restore removes your exclusion; search and selected size filters still apply.
- **Comparison controls** — size chips, €/litre or €/bottle, and toggle delivery costs on or off.
  With delivery enabled, both prices include the applicable delivery or local pickup fee; fulfilment chips
  identify included delivery fees rather than suggesting another charge. In-store prices stay unchanged.
- **Pickup aware** — set your city in the shared header's **Settings** menu (default Vilnius, remembered).
  The preference applies to search and basket without a city picker in either page's controls.
  Where a shop has a click & collect point in
  your city (e.g. IKI, Maxima/Barbora, Baltic XL, Rimi, Bottlery, Amber Drinks, Vynomeka) the free pickup is used for ranking;
  pickup elsewhere is shown ("free pickup only in Kaunas") but not counted. Where there is no pickup point in your
  city, courier delivery costs are used for online offers. Local pickup badges stay concise ("free pickup");
  city, address and pickup-point details are listed on the Stores page.
- **Purchase options** — in-store and online prices remain distinct when they differ; matching products at the same
  price share a card, including shelf-price estimates. Rimi's in-store Pricelio prices are included alongside its online listings.
- **Shelf-price estimates** — for retailers with verified physical stores, an online catalogue price is also treated
  as an estimate for walk-in purchases when no matching shelf observation exists. Actual shelf and online offers stay
  separate; explicitly online-only offers are not converted. Prices and branch-level availability may differ.
- **Search history** — recent and ⭐ pinned searches with the last best price; suggestions while typing.
  Suggestions open only when editing or pressing ArrowDown, not when focusing an unchanged query or opening results.
  The search field's clear button works on desktop and mobile, keeps the input focused and leaves current results
  visible until another search is submitted.
- **Basket optimiser (`/basket`)** — add a shopping list of bottles and get the cheapest way to buy all of them,
  split across stores. Honors each store's free-delivery threshold, minimum order and click & collect, and treats
  a chain's online and in-store (shelf) prices as separate options. Shows the cheapest split plus a fewer-parcels
  alternative when it costs little extra, every known store and price per bottle (not just the chosen one), and
  direct links to each product/store. Each item's size chips toggle one or more allowed bottle sizes;
  offers outside that set are excluded. **Any size**
  selects the best shelf €/L offer per store/channel (using the full volume for multipacks), with lower
  purchase price breaking ties. Known volumes rank ahead of unknown volumes; unknown-volume offers remain
  available under Any size only. Plans then minimise the total purchase cost including delivery/pickup,
  not the basket's combined €/L. Unavailable sizes are never silently substituted, and partial plans are
  labelled explicitly. Each item is a single expandable card with search-style size chips and quantity
  controls (minimum one). Flexible size chips keep all selected sizes (e.g. **700 ml / 1 L**); Any size
  leaves sizes unrestricted. Multiple sizes use the same best shelf €/L selection per store as Any size,
  but only among the allowed sizes. Saved selections survive reloads, and unavailable sizes are retained
  rather than silently substituted.
  Search and basket text-entry actions compare matching products across stores and sizes (or the selected flexible size set).
  Search results use a compact cart button to add the product shown on that card; its accessible label names the product and store.
  It adds the current search query as a flexible basket item, preselecting the clicked retailer and known bottle size.
  Those preferences remain editable through the basket's size chips and store dropdown; an unknown size leaves size
  unrestricted. Matching uses the query within the selected size/store preferences rather than locking the clicked
  listing's identity, and unavailable preferences are not relaxed automatically. Basket summaries use a consistent
  size · store label, show the name of a sole matching store, and visually select a sole size without saving a
  constraint. They omit Any size/Any store choices when only one matching option is available. Existing exact
  selections migrate to flexible preferences while preserving their query, quantity, retailer and size constraints;
  missing retailer/size preferences default to the recorded origin and product volume. Plan lines use the selected
  offer's actual product title. Store offers use a compact
  table: bottle/pack volume, bottle/pack price, and a prominent €/L column, with product links on
  store names and units in the headers rather than every row.
  Quantities count bottles, or complete packs for multipack offers; each line's
  entire quantity comes from one store. Line totals use the requested quantity. The basket, selected sizes
  and quantities persist across visits, like search history. Plan cards align item amounts, fulfilment fees and the
  final store total in one right-hand column, reading top to bottom without repeating the goods subtotal or per-bottle price.
  Product lines show
  the requested quantity and line total; the offer table keeps per-bottle/pack prices regardless of quantity.
  The **⋯** actions menu beside Add offers **Expand all**, **Collapse all**, and a separated **Clear basket**.
  Bulk expansion controls affect only item details, not quantities, size selections or purchase plans.
  Fulfilment labels retain the selected delivery, pickup or in-store route even when its fee is zero.
- **Caching** — results are cached per source for 12 h (prices don't change often); "Refresh prices" bypasses it.

## Data sources

| Source | Stores | How |
| --- | --- | --- |
| [Pricelio](https://pricelio.app) | Maxima/Barbora, Iki, Promo Cash&Carry, Lidl*, … | JSON API (online and in-store prices) |
| [Rimi](https://www.rimi.lt/e-parduotuve) | Rimi | HTML search page |
| [Drinkas](https://drinkas.lt) | Drinkas | HTML search page (OpenCart) |
| [Gėrimas.lt](https://gerimas.lt) | Gėrimas | Shopify `search/suggest.json` |
| [Anereta](https://www.anereta.lt) | Anereta | WooCommerce Store API |
| [Bottlery](https://bottlery.eu) | Bottlery | WooCommerce Store API |
| [Baltic XL](https://www.balticxl.lt) | Baltic XL | HTML search page |
| [Amber Drinks](https://www.amberdrinks.lt) | Amber Drinks | Magento HTML search page |
| [Prike](https://prikeshop.lt) | Prike | WooCommerce Store API |
| [Wine Maker](https://winemaker.lt) | Wine Maker | WooCommerce Store API |
| [SmartAkcija](https://smartakcija.lt/stipriojo-alkoholio-kainos) | Vynoteka, Promo Cash&Carry | Server-rendered product pages and structured offers |
| [Vynomeka](https://www.vynomeka.lt) | Vynomeka (Vyno Meka shops; not Vynoteka) | HTML search page, up to 4 pages |

* whatever chains Pricelio happens to cover for a given product. Its Promo Cash&Carry coverage is limited to
non-alcoholic items; SmartAkcija adds alcohol offers for Promo and Vynoteka.

**Vynomeka** (checked 2026-12-22) — robots.txt allows `/paieska`; no age gate or bot protection, and direct
requests work locally and from Vercel. Search returns 32 listings per page, most expensive first (sort and page
size are session-only), so the adapter reads at most 4 pages (128 listings) and warns when a broad query has more.
Search lists orderable products only. There is no EAN on listings. Prices use split euro/cent markup
(`19<sup>95</sup> €`); any other arrangement of numeric fragments (other than a plain `19.95`/`19,95`) is reported
as an unreadable listing rather than guessed. Each later results page is validated separately: failed, unrecognised,
empty or fully repeated pages keep the other pages' offers with a warning, and a material shortfall against the
declared result count is also flagged. Courier €4.50, free from €80, no minimum order; free pickup at the Vilnius (2), Kaunas and
Utena shops. Web prices are also used as shelf-price estimates for walk-in purchases. The site footer prohibits
copying its content without consent; Scout only reads search results on demand and links back to the retailer.

Delivery fees used for ranking are on the in-app **Stores** page (`lib/stores.ts`, with source links).
They assume a Vilnius courier delivery; when a store's fee is unknown a typical €4.99 is assumed and
labelled "est.".

**Wine:** search works the same way for wine as for spirits — match a specific name (producer, grape variety,
region), not a generic word like "wine"; store-side search for bare category words is unreliable (e.g. Baltic
XL and Amber Drinks, which stock little wine, don't surface anything for "vynas" even though they do for
e.g. "sauvignon blanc"). Prike and Wine Maker add dedicated, wine-heavy catalogues on top of the supermarkets
(via Pricelio) and the existing liquor shops, all of which already carry mainstream wine.

**Not covered (yet):** Barbora directly (bot-protected; its prices do arrive via Pricelio, see above),
Vynoteka directly (its internal API hangs; SmartAkcija provides supplemental offers), Krepza and KurPigiausia (client-rendered), Norfa directly (no regular-price alcohol
feed found; see below), and Lidl directly (no public prices).

**Revisit later:**
- **Norfa** (checked 2026-12-18) — public promotional catalogues exist, and Pricelio has limited Norfa coverage,
  but none of the six tested beverages (Aperol, Campari, Buffalo Trace, Jameson, Bacardi Carta Blanca, Coca-Cola)
  returned a Norfa price. Revisit when verified Norfa alcohol prices become available.
- **Sangaida.lt** — custom-built, client-rendered front end; no spirits anyway (mixers/syrups only), worth a
  look if that category gets added.

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm test` | Unit tests (parsers run against saved fixtures in `tests/fixtures`) |
| `npm run smoke` | Manual live source health check against the owner-approved controls; `npm run smoke -- --source balticxl` checks one source. See [Source health checks](#source-health-checks). |
| `npm run lint` | ESLint |

### Environment variables (optional)

| Variable | Default | Meaning |
| --- | --- | --- |
| `CACHE_TTL_HOURS` | `12` | How long search results are cached per source |
| `CACHE_DIR` | `.cache/search` (OS temp dir on Vercel) | Where the file cache lives |
| `NORD_SOCKS_USER` / `NORD_SOCKS_PASS` | — | NordVPN **service credentials** (Nord Account → Advanced settings → Set up manually → Service credentials — not your login). Routes Pricelio, Bottlery, and SmartAkcija through a residential SOCKS5 proxy; see below. |
| `NORD_SOCKS_HOST` | `se.socks.nordhold.net:1080` | SOCKS5 proxy host:port, if you want a different NordVPN exit than Sweden |

## Source health checks

`npm run smoke` is a **manual** health check (run it about once a week, or after a source looks odd). It is not part
of `npm test`, CI or any schedule, and nothing runs it in the background.

```bash
npm run smoke                        # all 12 sources, 36 approved controls
npm run smoke -- --source balticxl   # one source; no other source is queried
SMOKE_QUERY="lillet blanc" npm run smoke [-- --source rimi]   # ad-hoc search instead of the controls
```

- **Controls.** `tests/live/canaries.json` holds three owner-approved control products per registered source
  (query, expected product, volume, reference URL, confirmation date). The check fails as *incomplete coverage* if a
  source has fewer than three approved controls or a control is malformed, unapproved, for an unknown source, or points
  at the same reference product as another control of that source (the same product in different sources is fine).
- **What it runs.** Each control's query goes through the real production adapter (`source.search`) with fresh,
  uncached requests and the usual proxy settings, at most three sources in parallel and one query at a time per source.
  Reference pages are never fetched directly: a control passes only when the search pipeline itself returns it.
- **Identity.** A control is identified by its reference: the product URL (scheme, `www.`, case, trailing slash and
  query string ignored), the Rimi product code, the Pricelio product UUID, or the SmartAkcija product page. Name and
  size alone are never enough. A same-name, same-volume listing under a different identity is reported as a
  *probable* replacement, not a pass. The matched listing's title must also contain every normalised `nameTokens`
  entry (brand and variant; case, diacritics and punctuation ignored), so a correct link with the wrong product name
  fails. It must also have the approved volume, a plausible price and a valid link; stock status is checked where the
  source provides it.
- **Statuses.**
  - `PASS`: everything was found.
  - `WARNING`: exit code 0. Some controls are missing, out of stock or slow, or the source reported partial
    extraction or a proxy fallback.
  - `FAIL`: a search errored (access, HTTP, timeout, transport, format or structure), a matched control had invalid
    data, or no control was found at all.
  - `INCOMPLETE`: approved coverage is missing.

  `FAIL` and `INCOMPLETE` exit non-zero.
- **Reports.** Every run writes a local, gitignored folder under `reports/source-health/<timestamp>[-<source>]/`:
  - `summary.md`: per-source and per-control table.
  - `results.json`: expected vs actual, extraction counts, request status, size and timing.
  - `investigation.md`: only when something is not `PASS`. Contains an unverified hypothesis, the reproduction command
    and a ready-to-paste Copilot investigation prompt.
  - `excerpts/`: sanitised response excerpts of at most about 4 KB each, with IPs, e-mails, credentials and tokens
    redacted. Offer snapshots (titles, links) in every report file get the same redaction.

  Nothing is uploaded and no issue is created automatically.

### Replacing a control

Controls are an owner-approved baseline. Never swap, remove or loosen one to make a check pass.

1. Investigate the failure first, using `investigation.md`. A retailer assortment or URL change is different from a
   parser regression or a local access problem (check Vercel Preview for the latter).
2. If the product really is gone, the owner picks a replacement and manually verifies it on the source: the exact
   product, its volume and its reference URL (Pricelio product UUID page, SmartAkcija product page or retailer product
   page).
3. Update the entry in `tests/live/canaries.json` with the new values and the new `confirmedAt` date, keeping
   `approvedBy: "owner"`.
4. Run `npm test` (catalogue completeness) and `npm run smoke -- --source <id>`.

## Deployment

Deployed on Vercel (Hobby, region `arn1` – Stockholm): **https://boozer-scout.vercel.app**. Every push to `main`
deploys automatically; manual deploy: `npx vercel deploy --prod`.

Known limitation: **Pricelio** (Maxima/Iki/…) and **Bottlery** sit behind Cloudflare rules that block requests from
cloud/datacenter IPs (including Vercel's) but allow residential ones. Both are routed through a residential SOCKS5
proxy (NordVPN's, see `NORD_SOCKS_*` above). **SmartAkcija** also returns HTTP 403 to direct Vercel requests, so its
adapter uses the same proxy path. Set those env vars in the Vercel project settings
too. If the proxy itself can't connect (expired credentials, a network that blocks the protocol, …), each request
retries directly; if that also works, the store still shows results but its status chip turns amber (⚠) with the
proxy error in the tooltip, and the failure is logged server-side — so a broken proxy won't go unnoticed even
though it no longer breaks the search. The cache on Vercel is per-instance and best-effort.

## How it works

```
Browser ──GET /api/search?q=──▶ Next.js route ──parallel──▶ source adapters (lib/sources/*)
   ▲                                │                              │
   └──── NDJSON stream ◀────────────┘◀── file cache (lib/cache.ts) ◀┘
ranking, filters, matching run client-side (lib/match.ts, lib/scoring.ts)
```

- Each adapter exports a pure `parseX()` function (unit tested against fixtures) and a `search()` that
  fetches with a 10 s timeout. A failing store never breaks the search — it just shows as ✗.
- The cache sits behind a small `Cache` interface so it can be swapped for Redis / Supabase when deployed. Results
  keep their source warnings on cache hits, and an empty result that came with a warning (e.g. unreadable listings)
  is not cached, so it can't pose as a trustworthy "no results".
- Adapters raise classified `SourceError`s (`access` for 401/403/429 and bot-protection pages, `http`, `format`,
  `structure` when a page has neither listings nor a recognised empty-results message). Partial extraction keeps the
  usable offers and adds a warning.

### Adding a store

1. Add the store (and its delivery policy) to `lib/stores.ts`.
2. Write `lib/sources/<store>.ts` exporting `parse<Store>()` and a `SourceAdapter`.
3. Register it in `lib/sources/index.ts`, save a fixture under `tests/fixtures/` and add a parser test.
4. Add a health-check profile in `lib/health/sources.ts` and three owner-approved controls to `tests/live/canaries.json`
   (`npm test` fails until coverage is complete).

## Tech

Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · TypeScript · Cheerio · Vitest
