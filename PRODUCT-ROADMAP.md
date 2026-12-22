# Product roadmap and decision dashboard

## Current focus · 2026-12-22

Standalone feature development ends with the transition to [Boozer #45](https://github.com/fgolos/boozer/issues/45). Keep Scout usable until the replacement passes acceptance. GitHub issues track execution.

1. **Done — [#19 · Manual source health checks](https://github.com/fgolos/boozer-scout/issues/19)** ([PR #22](https://github.com/fgolos/boozer-scout/pull/22)). Establish owner-approved controls and local diagnostics for existing sources. No scheduled checks.
2. **Done — [#18 · Vynomeka](https://github.com/fgolos/boozer-scout/issues/18)** ([PR #25](https://github.com/fgolos/boozer-scout/pull/25)). Resolve feasibility and extend the same checks if feasible. Keep current Search and Basket acceptance through this step.
3. **[#20 · Retire Basket and prepare search](https://github.com/fgolos/boozer-scout/issues/20).** Remove Basket separately, preserve fulfilment data and verify the search-only baseline. Basket removed; fulfilment rules kept in `lib/fulfilment.ts`; migration facts and the post-change live baseline are in [BOOZER-MIGRATION.md](./BOOZER-MIGRATION.md).
4. **Next — [Boozer #45 · Integration](https://github.com/fgolos/boozer/issues/45).** Port the engine, adapters and checks to the existing Boozer project. Compare controls and verify cloud access, DEV and approved Production cutover before retiring Scout.

One engine will serve a minimal direct mobile search page and Boozer MCP. ChatGPT plans purchases on demand using wishlist, history, budget and preferences. Keep store rules, price comparisons and source diagnostics. Drop the saved basket and optimizer. No standalone Scout MCP, scheduled monitoring or alerts.

## Historical backlog

The sequence above supersedes earlier priorities. Basket proposals are retired. Other standalone enhancements, including issues [#1](https://github.com/fgolos/boozer-scout/issues/1), [#2](https://github.com/fgolos/boozer-scout/issues/2), [#4](https://github.com/fgolos/boozer-scout/issues/4) and [#6](https://github.com/fgolos/boozer-scout/issues/6), are deferred for reconsideration in Boozer. Preserve PD identifiers and past decisions for reference.

Baseline: 2026-11-06. Based on an expert review of the implementation and the running
search and basket at desktop and 390px mobile widths, not a user study. Findings
are hypotheses to validate; new features below are proposals, not commitments.

## How to track work

For items with GitHub issues, the issue is authoritative. The detailed scopes below are
the migration baseline, not a second specification to keep synchronized. Update this
document only when product direction, dependencies, or the proposal backlog changes.
IDs are permanent: do not renumber or delete rejected/completed items.

For proposals not yet promoted to issues, the checklist remains their planning register.
When creating an issue, replace its local status/checkbox with an issue link.
[GitHub Project #1](https://github.com/users/fgolos/projects/1) aggregates execution
statuses using the vocabulary below. All six Phase 1 issues are included.

| Status | Meaning |
| --- | --- |
| New | Captured proposal; scope or design may still need a decision. |
| Ready | Scope and acceptance criteria agreed; ready to implement. |
| In progress | Actively being worked on in a dedicated chat. |
| Blocked | Cannot proceed; record the blocker and the next action. |
| Deferred | Intentionally postponed; record why and when to reconsider. |
| Rejected | Explicitly declined; retain the rationale to avoid proposing it again. |
| Implemented | Persistent implementation verified against the acceptance criteria. |

- Keep proposal boxes unchecked except for Implemented items. Rejected is not the same as done.
- Before starting a chat, read this document, the linked issue, and relevant current code.
  Confirm scope and any open behavioral decisions, then record that work has started in
  the issue and set In Progress in Project #1.
- At the end of the chat, update the issue with decisions, implementation summary,
  validation, remaining work, and PR/commit if available. Close verified completed work
  as completed; close rejected work as not planned with a rationale. Use Project fields
  for richer statuses when available; otherwise state them explicitly in issue updates.
- Do not mark an item Implemented for a plan, partial fix, or unverified change. If only
  part is delivered, keep it open and describe what remains, or create a linked follow-up.
- Document any dependency discovered during implementation. Phase order is a priority
  recommendation, not an assertion that every preceding item is a prerequisite.
- Before implementing a behavior-changing item, agree the intended behavior. Preserve
  existing behavior outside that scope and update directly related documentation/tests.
- Add future proposals here with the next unused ID. Promote near-term work to issues;
  do not create another competing execution backlog.

### Dedicated-chat starter

> Read PRODUCT-ROADMAP.md and GitHub issue #3 (PD-01). Work on that issue only.
> Review the current implementation, confirm the scope and any behavioral decisions
> before changing them, implement and validate the agreed acceptance criteria, then
> update the issue with decisions, validation, and the implementation PR if available.
> Do not implement other roadmap items without agreement.

Replace the issue number and PD ID with the chosen item. An item can first have a
design-only chat if its open decisions are substantial; record the agreed design in
the issue and mark it Ready in Project #1.

## Dashboard

### Phase 1 - clarity and safe interactions

- **PD-01: Mobile product identity** - [#3](https://github.com/fgolos/boozer-scout/issues/3)
- **PD-02: Exact-product and flexible basket selection** - [#5](https://github.com/fgolos/boozer-scout/issues/5)
- **PD-03: Explain in-store-first ranking** - [#4](https://github.com/fgolos/boozer-scout/issues/4)
- **PD-04: Explicit, accessible result hiding** - [#6](https://github.com/fgolos/boozer-scout/issues/6)
- **PD-05: Recoverable empty results** - [#1](https://github.com/fgolos/boozer-scout/issues/1)
- **PD-06: Accessibility foundations** - [#2](https://github.com/fgolos/boozer-scout/issues/2)

### Phase 2 - trustworthy, actionable comparisons

- [ ] **PD-07: Explicit fulfilment choice and visible city** | New
- [ ] **PD-08: Basket recommendation summary and confidence** | New
- [ ] **PD-09: Choose a plan and use a shopping checklist** | New
- [ ] **PD-10: Safe basket deletion** | New
- [ ] **PD-11: Respect size intent in search** | New
- [ ] **PD-12: Search recovery and language assistance** | New
- [ ] **PD-13: Understandable source progress and failures** | New
- [ ] **PD-14: Price freshness and uncertainty** | New
- [ ] **PD-15: Price hierarchy follows comparison mode** | New
- [ ] **PD-16: Saved searches accessible from results** | New

### Phase 3 - repeat-use functionality

- [ ] **PD-17: Shareable comparisons and baskets** | New
- [ ] **PD-18: Quantity-aware search comparison** | New
- [ ] **PD-19: Named lists and multi-item entry** | New

### Later - discovery and data-dependent features

- [ ] **PD-20: Equivalent-product grouping** | New
- [ ] **PD-21: Reliable price history** | New
- [ ] **PD-22: User-set price alerts** | New
- [ ] **PD-23: Convenience-aware optimisation** | New
- [ ] **PD-24: Price-bar design experiment** | New
- **PD-25: Source expansion feasibility** - [#10](https://github.com/fgolos/boozer-scout/issues/10)
- [ ] **PD-26: Shared production cache** | New

## Item scopes and acceptance criteria

### PD-01 - Mobile product identity

**Finding:** Retailer-specific Add buttons compete with titles. At 390px, truncated
titles make original and flavoured variants difficult to distinguish.

**Done when:** Titles have sufficient dedicated space at mobile and desktop widths;
variant, size, pack count, and ABV are readable where known; long names and missing
attributes are handled without overlap or misleading inference. Verify original
versus flavoured products at 390px and a narrower supported viewport.

### PD-02 - Exact-product and flexible basket selection

**Finding:** Broad queries can select another variant, while a result-card Add should capture
the user's immediate preference without locking the basket to an immutable listing.

**Decision:** All Add actions create flexible query items. Search and text-entry Add use the
current query and any selected sizes, with no store filter. A result-card Add uses that same
query and preselects the clicked offer's retailer and known bottle size. Those filters stay
editable in the basket; normal query matching may choose any matching offer within them.
Unknown offer size leaves size unrestricted. Unavailable filters are never relaxed
automatically. Existing saved exact selections migrate to flexible filters, preserving item
ID, query, quantity, and any existing store/size constraints; absent constraints default to
the old selection's origin retailer and product volume.

**Done when:** Add actions communicate and preserve query/store/size intent through reload
and optimisation; plan lines identify the actual selected product; result-card selections
remain editable and never silently relax their store/size preferences. Cover unavailable
items and migration of saved exact selections.

### PD-03 - Explain in-store-first ranking

**Finding:** One numbered list looks globally price-sorted, but shelf offers rank first.

**Done when:** Distinct In store and Online sections and explanatory copy make this
ordering understandable. Recommendation labels are scoped accurately. Preserve the
existing ranking policy unless a separate behavior change is explicitly agreed.

### PD-04 - Explicit, accessible result hiding

**Finding:** Clicking a title word hides results instead of opening the product.

**Done when:** Titles open the appropriate retailer destination when available;
Hide this result and Exclude a word are explicit secondary actions, usable by keyboard
and touch. Preserve per-search exclusions, Undo, and restoration.

### PD-05 - Recoverable empty results

**Finding:** Filtering controls disappear when no offers remain.

**Done when:** Relevant filters remain accessible at zero results. Empty states explain
the cause and offer appropriate recovery actions: clear sizes, enable sources, or review
hidden results. Distinguish no matches from failed/incomplete source coverage.

### PD-06 - Accessibility foundations

**Finding:** Small secondary targets, muted text, keyboard gaps, and an explicit
maximum zoom setting need attention.

**Done when:** Browser zoom is not explicitly restricted; affected controls have visible
focus, correct accessible names/states, and keyboard operation. Verify text contrast
against WCAG AA and touch targets against WCAG 2.2 minimum target-size requirements,
aiming for 44px primary touch targets. Check reduced-motion handling for loading animation.
PD-04 owns the title-hiding redesign; avoid duplicating that work.

### PD-07 - Explicit fulfilment choice and visible city

**Finding:** Including delivery cost can still automatically select local pickup.
City affects recommendations but is only exposed inside Settings.

**Decision first:** Define Any method, In store, Pickup, and Home delivery behavior,
defaults, persistence, and compatibility with existing shelf-first basket selection.

**Done when:** Search and basket honor the agreed fulfilment preference consistently;
city and selected method are visible; product price, applicable fees, and total are clear.
Existing default behavior remains until the new choice is agreed and tested.

### PD-08 - Basket recommendation summary and confidence

**Finding:** Recommendations sit below the item list; "Fewer parcels" can include store
visits. Loading and partial coverage can weaken the meaning of "cheapest overall."

**Done when:** A compact persistent summary shows total and item coverage. Plans
distinguish visits, pickups, and deliveries; alternatives state cost/convenience trade-offs.
Provisional and partial plans are clearly labelled beside their totals, including missing items.

### PD-09 - Choose a plan and use a shopping checklist

**Done when:** A user can select a plan and obtain a store-grouped checklist with
product links, relevant fulfilment details, and purchased-item controls. Decide persistence
and how price/availability changes affect the selected plan before implementation.
Depends on PD-02 and PD-08.

### PD-10 - Safe basket deletion

**Done when:** Individual removal is reversible; clearing a basket has confirmation or
a reliable Undo. Restoration retains quantities, size selections, and retailer constraints.

### PD-11 - Respect size intent in search

**Finding:** A query such as "Koskenkorva 1L" has its size stripped and does not filter results.

**Decision first:** Agree how parsed bottle/pack sizes become explicit filters and what
to do when that size is unavailable.

**Done when:** Detected size intent is visible and removable, survives the intended
navigation flows, and is never silently replaced. Cover multipacks and ambiguous inputs.

### PD-12 - Search recovery and language assistance

**Finding:** Strict token matching does not infer translations or recover spelling.

**Done when:** Poor/empty searches offer useful broader-query or verified alternative-term
suggestions. Uncertain matches are never silently mixed with exact matches. Start with
explicit recovery; agree evidence and scope before adding fuzzy or multilingual matching.

### PD-13 - Understandable source progress and failures

**Finding:** A thin colored strip hides progress, coverage, and failure details.

**Done when:** Visible text explains checked/pending/failed source counts without relying
on color. Details distinguish no matches, warnings, and failures and offer an appropriate
retry. Ordinary success stays unobtrusive; filters remain understandable.

### PD-14 - Price freshness and uncertainty

**Finding:** Footer-level cache age does not explain an individual observation's freshness.
Basket source-level coverage is also less visible than search coverage.

**Done when:** Relevant offers/plans distinguish fetch/check time from observed price age
when known, and identify estimated fees and incomplete coverage. Unknown age is not presented
as fresh. Refresh behavior and limitations are clear in search and basket.

### PD-15 - Price hierarchy follows comparison mode

**Finding:** Selecting bottle-price sorting leaves the visual emphasis on EUR/L.

**Done when:** The chosen comparison metric is visually primary while purchase price,
volume, unit price, and included fees remain unambiguous. Test both sort modes and both
fee-inclusion states, including multipacks and unknown volume.

### PD-16 - Saved searches accessible from results

**Done when:** Recent/pinned searches can be reached and switched from the results view
without returning home; existing pin/remove behavior remains available on mobile and desktop.

### PD-17 - Shareable comparisons and baskets

**Decision first:** Agree URL/payload format, privacy, compatibility, and size limits.

**Done when:** Opening a shared comparison reproduces query, city, sizes, sort, and
fee/fulfilment preference. Shared baskets reproduce item selection intent, quantities,
sizes, and retailer constraints without silently overwriting the recipient's saved basket.
Depends on PD-02 and PD-07 so the shared state has stable semantics.

### PD-18 - Quantity-aware search comparison

**Finding:** Basket quantities exist, but single-search comparisons assume one purchase unit.

**Done when:** Search supports quantity; delivery is charged once; minimum/free-delivery
thresholds use the requested quantity. Bottle versus pack quantities and totals are explicit.
Search and basket use consistent fee rules. Agree interaction with PD-07 before starting.

### PD-19 - Named lists and multi-item entry

**Done when:** Users can save, rename, duplicate, and revisit lists and paste multiple
items with a preview of parsed entries. Define duplicate and quantity handling; migrate
the current saved basket without data loss.

### PD-20 - Equivalent-product grouping

**Done when:** A reviewed identity model groups equivalent products across retailers,
while distinguishing flavours, strengths, bottle sizes, and packs. Matching uncertainty
is explicit and tested against representative fixtures. PD-02's exact-item semantics
must inform the model; this broader project is not a prerequisite for all PD-02 work.

### PD-21 - Reliable price history

**Done when:** Durable observations identify comparable product/pack, retailer, channel,
price, and observation time; history distinguishes missing observations from actual price
changes. Retention and storage are agreed. Depends on PD-20.

### PD-22 - User-set price alerts

**Done when:** A user can set a target for a specific comparable product/size, manage or
disable alerts, and understand the price/fulfilment basis. Delivery, consent, and duplicate
notification behavior are agreed and tested. Depends on PD-21.

### PD-23 - Convenience-aware optimisation

**Done when:** Agreed constraints such as maximum store visits produce feasible plans
with explicit price/convenience trade-offs. Delivery-only behavior belongs to PD-07.
Explore an "available today" collection/in-store plan, but do not claim same-day
availability without supporting data. Distance-aware work needs reliable branch data.
Depends on PD-07.

### PD-24 - Price-bar design experiment

**Done when:** Compare otherwise equivalent cards with and without horizontal price bars,
using scanning accuracy, decision time, and mobile density. Record evidence and the
keep/change/remove decision; do not remove bars merely on aesthetic preference.

### PD-25 - Source expansion feasibility

**Legacy ideas:** Barbora direct, Vyno klubas, and the README's source-specific
revisit notes.

**Current integration:** [#10 - Integrate SmartAkcija as a supplemental price source](https://github.com/fgolos/boozer-scout/issues/10).

**Vynomeka (#18, 2026-12-22): proceed.** Public server-rendered search (`/paieska`, allowed by robots.txt), no age gate or bot protection, direct access without the SmartAkcija proxy. Adds Vyno Meka walk-in/pickup shops (Vilnius, Kaunas, Utena) and mixer depth (Monin purées, juices and syrup flavours not found elsewhere), with a few cheaper minis and syrups; mainstream spirits are usually priced at or above the cheapest existing source. Maintenance: one HTML adapter with split euro/cent prices and capped pagination (most expensive first), covered by three owner-approved controls.

**Production status (2026-12-18):** Direct SmartAkcija requests from Vercel initially returned HTTP 403. The owner explicitly authorized proxy-routed requests through the existing NordVPN SOCKS5 path; PR #14 uses that path and a 20-second source timeout. The final production deployment returned four fresh Aperol offers across Vynoteka and ePROMO with provenance and retailer URLs, and Search/Basket displayed the corresponding offers as intended. Basket regression tests verify Vynoteka pickup/delivery rules; live Basket selected shelf estimates, so that online route was not separately displayed. No independent legal review is claimed; no outage injection was performed.

**Done when:** Record feasibility, lawful/public access constraints, incremental coverage,
maintenance cost, and a proceed/defer/reject decision for each candidate. Research alone does
not imply an adapter ships; approved implementation is tracked in the linked issue. Keep current
source limitations documented in the README.

### PD-26 - Shared production cache

**Finding:** Deployment is already documented, but the current cache uses per-instance files.

**Done when:** Agree a need based on reliability/cost/latency evidence, then implement
and verify shared caching, expiry, refresh/bypass, and explicit failure behavior. Preserve
per-source isolation and existing cache semantics. Do not select infrastructure by default.

## Reconciliation of previous backlogs

All ten unchecked items from the former `TODO.md` are retained:

| Former item | Dashboard item |
| --- | --- |
| Explicit title-word hiding | PD-04 |
| In-store / Online sections | PD-03 |
| Source status and failures | PD-13 |
| Actionable empty states | PD-05 |
| Explicit collection/delivery choice | PD-07 |
| Quantity-aware comparison | PD-18 |
| Complete comparison in URL | PD-17 |
| Saved/pinned searches from results | PD-16 |
| Price-drop tracking | PD-20, PD-21, PD-22 |
| Price-bar experiment | PD-24 |

The old README roadmap also contained partly or already delivered work:

| Legacy entry | Reconciliation |
| --- | --- |
| Basket quantities | Already available at baseline; not new work. See [BasketApp](https://github.com/fgolos/boozer-scout/blob/203850d8273832038f7d9acadaf91d9714aec4f5/components/BasketApp.tsx) and [basket tests](https://github.com/fgolos/boozer-scout/blob/203850d8273832038f7d9acadaf91d9714aec4f5/tests/basket.test.ts) (removed in #20). Search quantity comparison remains PD-18. |
| Override a basket item's store | Retailer constraints already exist at baseline in [BasketApp](https://github.com/fgolos/boozer-scout/blob/203850d8273832038f7d9acadaf91d9714aec4f5/components/BasketApp.tsx). Exact-listing intent remains PD-02; avoiding all recomputation is not adopted as a requirement. |
| Available-today plan | Retained for feasibility/design in PD-23, with availability caveats. |
| More sources | Retained as PD-25. |
| Deploy to Vercel with a shared cache | Deployment is documented in [README](./README.md#deployment) with [Vercel configuration](./vercel.json); shared caching remains PD-26, not complete. |
| Price history and alerts | Retained as PD-21 and PD-22, with product identity prerequisite PD-20. |

## Activity and decisions

Use this log for roadmap-level changes and migrations. Task-level decisions,
rejection/defer reasons, and verification belong in the linked issues so subsequent
chats do not depend on conversation history or duplicated status records.

| Date | Item | Outcome / decision | Validation / follow-up |
| --- | --- | --- | --- |
| 2026-11-06 | Baseline | Consolidated design-review recommendations, all ten TODO entries, and the legacy README roadmap. No proposed behavior changes approved or implemented by this documentation update. | Existing basket quantities/retailer constraints and file-cache implementation checked. Start with PD-01; confirm scope in its dedicated chat. |
| 2026-11-06 | Phase 1 migration | Created six linked GitHub issues with acceptance criteria, scope boundaries, starting points, and workflow guidance. GitHub now owns their execution tracking; later items remain proposals here. | No application behavior changed. Suggested next: PD-01 / #3, then the PD-02 / #5 design decision. GitHub Project setup remains a suggested next step. |
| 2026-11-06 | Dashboard setup | Project #1 configured with seven statuses and all six Phase 1 issues; repository link confirmed by the user. | Project fields and all six New item statuses verified through GitHub CLI. |
| 2026-11-06 | PD-02 design update | Result-card Add creates a flexible query with the clicked retailer and known size preselected as editable preferences; existing exact selections migrate to those preferences. | User decision and implementation outcome recorded in issue #5. |
| 2026-12-22 | Transition to Boozer | Owner selected #19 → #18 → #20 → fgolos/boozer#45. | Keep direct search and on-demand MCP access. Retire Basket before migration. |
| 2026-12-22 | #20 Basket retirement | Removed the `/basket` optimiser, saved list, result-card add actions and navigation; `/basket` redirects to search. Saved `boozer-scout:basket` data is left untouched and unused. Order-level fee, minimum, threshold and pickup rules moved unchanged to `lib/fulfilment.ts`. Fixed the SearchBox delayed-close race behind the intermittent test failure. | Offline tests 344 → 275 (Basket-only tests removed); live smoke PASS 36/36 before and after with identical matches. Migration facts in [BOOZER-MIGRATION.md](./BOOZER-MIGRATION.md). Boozer #45 remains open. |
