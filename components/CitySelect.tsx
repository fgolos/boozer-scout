'use client'

import type { RankOptions } from '@/lib/scoring'
import { CITIES } from '@/lib/usePrefs'

type Props = {
  options: RankOptions
  onChange: (next: RankOptions) => void
}

/** Home-city picker — a separate flex item so it can sit right beside the results count and wrap independently. */
export default function CitySelect({ options, onChange }: Props) {
  return (
    <label
      className="flex items-center"
      title="We'll automatically use a store's free (or cheapest) pickup point here instead of courier delivery, whenever one exists."
    >
      <span className="sr-only">My city</span>
      <select
        className="bg-white border border-gray-200 rounded-full px-2 py-1 text-xs font-medium hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        value={options.city ?? ''}
        onChange={(e) => onChange({ ...options, city: e.target.value || null })}
      >
        {CITIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
        <option value="">Elsewhere (delivery only)</option>
      </select>
    </label>
  )
}
