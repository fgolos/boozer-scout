'use client'

import { formatVolume } from '@/lib/normalize'
import type { RankOptions } from '@/lib/scoring'
import { CITIES } from '@/lib/usePrefs'

type Props = {
  options: RankOptions
  sizes: number[]
  onChange: (next: RankOptions) => void
}

const pill = (active: boolean) =>
  `px-3 py-1 rounded-full text-xs font-medium border transition ${
    active ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-200 text-gray-600 hover:border-indigo-300'
  }`

export default function FilterBar({ options, sizes, onChange }: Props) {
  const set = (patch: Partial<RankOptions>) => onChange({ ...options, ...patch })
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="flex gap-1" role="group" aria-label="Sort">
        <button type="button" className={pill(options.sort === 'perL')} onClick={() => set({ sort: 'perL' })}>
          € / litre
        </button>
        <button type="button" className={pill(options.sort === 'total')} onClick={() => set({ sort: 'total' })}>
          € / bottle
        </button>
      </div>

      <div className="flex gap-1" role="group" aria-label="Channel">
        {(['all', 'online', 'offline'] as const).map((c) => (
          <button key={c} type="button" className={pill(options.channel === c)} onClick={() => set({ channel: c })}>
            {c === 'all' ? 'All' : c === 'online' ? '🚚 Online' : '🏪 In store'}
          </button>
        ))}
      </div>

      {sizes.length > 1 && (
        <div className="flex flex-wrap gap-1" role="group" aria-label="Size">
          <button type="button" className={pill(options.sizeL == null)} onClick={() => set({ sizeL: null })}>
            Any size
          </button>
          {sizes.map((s) => (
            <button key={s} type="button" className={pill(options.sizeL === s)} onClick={() => set({ sizeL: s })}>
              {formatVolume(s)}
            </button>
          ))}
        </div>
      )}

      <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer select-none">
        <input
          type="checkbox"
          className="accent-indigo-600 w-4 h-4"
          checked={options.includeShipping}
          onChange={(e) => set({ includeShipping: e.target.checked })}
        />
        Include delivery
      </label>

      <div className="flex items-center gap-3 text-xs text-gray-600">
        <label className="flex items-center gap-1" title="Your city — used to find free click & collect points">
          <span aria-hidden>📍</span>
          <span className="sr-only">My city</span>
          <select
            className="bg-white border border-gray-200 rounded-full px-2 py-1 text-xs font-medium hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            value={options.city ?? ''}
            onChange={(e) => set({ city: e.target.value || null })}
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="">Elsewhere (no pickup)</option>
          </select>
        </label>
        <label className="flex items-center gap-2 cursor-pointer select-none" title="Count free pickup in your city instead of courier delivery">
          <input
            type="checkbox"
            className="accent-indigo-600 w-4 h-4"
            checked={options.allowPickup}
            disabled={!options.city}
            onChange={(e) => set({ allowPickup: e.target.checked })}
          />
          Pickup OK
        </label>
      </div>
    </div>
  )
}
