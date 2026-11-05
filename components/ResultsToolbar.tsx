'use client'

import { Segmented, SwitchFlanked } from './controls'
import FilterBar from './FilterBar'
import type { RankOptions } from '@/lib/scoring'

type Props = {
  count: number
  sizes: number[]
  options: RankOptions
  onChange: (next: RankOptions) => void
}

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
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        {offersHeading}
        <div className="flex items-center justify-between gap-4 sm:shrink-0">
          {sortControl}
          {deliveryControl}
        </div>
      </div>

      {hasSizes && <FilterBar options={options} sizes={sizes} onChange={onChange} />}
    </div>
  )
}
