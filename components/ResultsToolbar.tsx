'use client'

import { Segmented, SwitchFlanked } from './controls'
import FilterBar from './FilterBar'
import type { RankOptions } from '@/lib/scoring'

type Props = {
  query: string
  count: number
  sizes: number[]
  options: RankOptions
  onChange: (next: RankOptions) => void
  onAddToBasket: () => void
}

export default function ResultsToolbar({ query, count, sizes, options, onChange, onAddToBasket }: Props) {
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
  return (
    <div className="space-y-1.5">
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-2 sm:justify-start sm:gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400 shrink-0">{count} offers</h2>
          <button
            type="button"
            onClick={onAddToBasket}
            aria-label={`Add “${query}” to basket`}
            title={`Add “${query}” to basket for store comparison`}
            className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
          >
            Add to basket
          </button>
        </div>
        <div className="flex items-center justify-between gap-4 sm:shrink-0">
          {sortControl}
          {deliveryControl}
        </div>
      </div>

      {hasSizes && <FilterBar options={options} sizes={sizes} onChange={onChange} />}
    </div>
  )
}
