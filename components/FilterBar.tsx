'use client'

import { formatVolume } from '@/lib/normalize'
import type { RankOptions } from '@/lib/scoring'

type Props = {
  options: RankOptions
  sizes: number[]
  onChange: (next: RankOptions) => void
}

const pill = (active: boolean) =>
  `px-3 py-1 rounded-full text-xs font-medium border transition ${
    active ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-indigo-300'
  }`

/** Size filter chips — the only true content filter left; hidden entirely when a query only has one size. */
export default function FilterBar({ options, sizes, onChange }: Props) {
  if (sizes.length <= 1) return null
  const set = (patch: Partial<RankOptions>) => onChange({ ...options, ...patch })
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Size">
      <button type="button" className={pill(options.sizeFilter.length === 0)} onClick={() => set({ sizeFilter: [] })}>
        Any size
      </button>
      {sizes.map((s) => {
        const active = options.sizeFilter.includes(s)
        return (
          <button
            key={s}
            type="button"
            aria-pressed={active}
            className={pill(active)}
            onClick={() => set({ sizeFilter: active ? options.sizeFilter.filter((x) => x !== s) : [...options.sizeFilter, s] })}
          >
            {formatVolume(s)}
          </button>
        )
      })}
    </div>
  )
}
