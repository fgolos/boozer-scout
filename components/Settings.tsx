'use client'

import CitySelect from './CitySelect'
import Dropdown from './Dropdown'
import { DEFAULT_RANK_OPTIONS } from '@/lib/scoring'
import { usePrefs } from '@/lib/usePrefs'

export default function Settings() {
  const [prefs, updatePrefs] = usePrefs()
  return (
    <Dropdown
      label="Settings"
      trigger={
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
          <path d="M4 7h16M4 17h16" />
          <circle cx="9" cy="7" r="3" fill="white" />
          <circle cx="15" cy="17" r="3" fill="white" />
        </svg>
      }
    >
      <div className="w-60 space-y-2">
        <p className="font-semibold text-gray-700">My city</p>
        <CitySelect options={{ ...DEFAULT_RANK_OPTIONS, city: prefs.city }} onChange={(options) => updatePrefs({ city: options.city })} />
        <p className="text-xs text-gray-500">Used for local pickup and delivery comparisons in search and basket.</p>
      </div>
    </Dropdown>
  )
}
