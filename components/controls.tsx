'use client'

export const selectedFilterClasses = 'bg-indigo-200 border-indigo-300 text-indigo-900'

export const filterPill = (active: boolean) =>
  `px-3 py-1 rounded-full text-xs font-medium border transition ${
    active
      ? `${selectedFilterClasses} hover:bg-indigo-300`
      : 'bg-white border-gray-200 text-gray-600 hover:border-indigo-300'
  } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-1`

const segPill = (active: boolean) =>
  `px-3 py-1 rounded-full text-xs font-medium transition ${
    active ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
  }`

type ToggleProps = { label?: string; a: string; b: string; value: boolean; onChange: (next: boolean) => void; ariaLabel?: string }

/** A fused two-option picker for a choice between two equally-valid named states (not a yes/no flag). */
export function Segmented({ label, a, b, value, onChange, ariaLabel }: ToggleProps) {
  return (
    <div className="inline-flex items-center gap-1.5">
      {label && <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{label}</span>}
      <div className="inline-flex items-center bg-gray-100 rounded-full p-0.5" role="group" aria-label={ariaLabel ?? label}>
        <button type="button" className={segPill(!value)} onClick={() => onChange(false)}>
          {a}
        </button>
        <button type="button" className={segPill(value)} onClick={() => onChange(true)}>
          {b}
        </button>
      </div>
    </div>
  )
}

type SwitchProps = {
  /** Shown as a caption before the control; omit for a compact single-label switch. */
  label?: string
  /** Shown to the left of the knob, bold when off; omit to only show the "on" label. */
  a?: string
  b: string
  value: boolean
  onChange: (next: boolean) => void
  /** Accessible name; required when `label` is omitted since it can no longer double as one. */
  ariaLabel?: string
}

/** A labelled on/off switch for a genuine yes/no option. With both `label`/`a`, end-labels flank the knob. */
export function SwitchFlanked({ label, a, b, value, onChange, ariaLabel }: SwitchProps) {
  return (
    <div className="inline-flex items-center gap-2">
      {label && <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 mr-0.5">{label}</span>}
      {a && <span className={`text-xs font-medium ${!value ? 'text-gray-900' : 'text-gray-400'}`}>{a}</span>}
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={ariaLabel ?? label}
        onClick={() => onChange(!value)}
        className={`relative inline-flex h-5 w-9 items-center rounded-full transition shrink-0 ${value ? 'bg-indigo-600' : 'bg-gray-300'}`}
      >
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${value ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </button>
      <span className={`text-xs font-medium ${value ? 'text-gray-900' : 'text-gray-400'}`}>{b}</span>
    </div>
  )
}
