'use client'

import CitySelect from './CitySelect'
import { Segmented, SwitchFlanked } from './controls'
import FilterBar from './FilterBar'
import type { RankOptions } from '@/lib/scoring'

type Props = {
  count: number
  sizes: number[]
  options: RankOptions
  onChange: (next: RankOptions) => void
}

/**
 * The whole row above the offer list: result count, city, size filter, sort and price-lens.
 *
 * Sort and Delivery are fixed, paired two-option controls, so they read well anchored to opposite
 * ends of a row. Size is a different shape of control — an open-ended, multi-select chip list that
 * can grow to a dozen+ items depending on the query — so forcing it into that same paired/balanced
 * rhythm (or right-aligning it alone) makes it look orphaned. Instead it gets its own row, always
 * left-aligned (its left edge quietly lines up with "{n} offers" above it) and last, so it reads as
 * "refine further" rather than competing with the other controls for balance.
 *
 * City and Sort+Delivery group differently per breakpoint (grouped together on desktop, opposite
 * ends of their own line on mobile), so those two clusters are rendered twice and toggled with
 * Tailwind's responsive `hidden`/`flex` — simpler and more robust than reordering a single row.
 *
 * Desktop (~2 lines):
 *   [{n} offers · city]                              [sort · + delivery]
 *   [sizes, left-aligned]
 *
 * Mobile (each cluster gets its own line so nothing wraps mid-control):
 *   [{n} offers]                                                  [city]
 *   [sort]                                                  [+ delivery]
 *   [sizes]
 */
export default function ResultsToolbar({ count, sizes, options, onChange }: Props) {
  const set = (patch: Partial<RankOptions>) => onChange({ ...options, ...patch })
  const hasSizes = sizes.length > 1

  const sortControl = (
    <Segmented
      ariaLabel="Sort"
      a="€ / litre"
      b="€ / bottle"
      value={options.sort === 'total'}
      onChange={(total) => set({ sort: total ? 'total' : 'perL' })}
    />
  )
  // Both prices use the same basis: shelf price, or shelf + delivery/pickup cost.
  const deliveryControl = (
    <SwitchFlanked
      b="Delivery"
      ariaLabel="Include delivery cost"
      value={options.includeShipping}
      onChange={(includeShipping) => set({ includeShipping })}
    />
  )
  const offersHeading = (
    <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400 shrink-0">{count} offers</h2>
  )

  return (
    <div className="space-y-1.5">
      {/* Desktop: offers+city grouped on the left, sort+delivery grouped on the right. */}
      <div className="hidden sm:flex items-center justify-between gap-x-4">
        <div className="flex items-center gap-2 min-w-0">
          {offersHeading}
          <CitySelect options={options} onChange={onChange} />
        </div>
        <div className="flex items-center gap-4 shrink-0">
          {sortControl}
          {deliveryControl}
        </div>
      </div>

      {/* Mobile: offers and city at opposite ends of their own line. */}
      <div className="flex sm:hidden items-center justify-between gap-x-4">
        {offersHeading}
        <CitySelect options={options} onChange={onChange} />
      </div>

      {/* Mobile: sort and delivery at opposite ends of their own line. */}
      <div className="flex sm:hidden items-center justify-between gap-x-4">
        {sortControl}
        {deliveryControl}
      </div>

      {options.includeShipping && (
        <p className="text-xs text-gray-500">
          Prices include delivery, or local pickup where available. In-store prices are unchanged.
        </p>
      )}
      {hasSizes && <FilterBar options={options} sizes={sizes} onChange={onChange} />}
    </div>
  )
}
