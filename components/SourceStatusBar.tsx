'use client'

import { useState } from 'react'
import type { SourceState } from '@/lib/useSearchStream'

const segmentColor = (s: SourceState, matchedCount: number) => {
  // Pending uses indigo (matching the loading spinner below) so it never reads as "zero results" greyed-out gray.
  if (s.status === 'pending') return 'bg-indigo-300 animate-pulse'
  if (s.status === 'error') return 'bg-red-400'
  if (s.status === 'ok' && matchedCount === 0) return 'bg-gray-300'
  if (s.status === 'ok' && s.warning) return 'bg-amber-400'
  return 'bg-emerald-400'
}

const segmentTitle = (s: SourceState, matchedCount: number) =>
  s.status === 'error'
    ? `${s.name}: ${s.error}`
    : s.status === 'ok' && s.warning
      ? `${s.name}: ${matchedCount} matching results — ${s.warning}`
      : s.status === 'ok'
        ? `${s.name}: ${matchedCount} matching results${s.cached ? ' (cached)' : ''}`
        : `${s.name}: searching…`

type Props = {
  sources: SourceState[]
  /** Source ids whose offers are hidden from the results below. */
  disabled: ReadonlySet<string>
  onDisabledChange: (next: Set<string>) => void
  /** Offers actually matching the query per source, after dedup — what chips should count, not raw fetch hits. */
  matchedCounts: ReadonlyMap<string, number>
}

export default function SourceStatusBar({ sources, disabled, onDisabledChange, matchedCounts }: Props) {
  const [expanded, setExpanded] = useState(false)
  if (sources.length === 0) return null

  // Alphabetical everywhere — bar segments and chips stay in the same order regardless of arrival order.
  const sorted = [...sources].sort((a, b) => a.name.localeCompare(b.name))
  const filterable = sorted.filter((s) => s.status === 'ok' && (matchedCounts.get(s.id) ?? 0) > 0)
  // Keep the list open while any store is switched off so the active filter stays visible.
  const open = expanded || disabled.size > 0

  const toggle = (id: string) => {
    const next = new Set(disabled)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onDisabledChange(next)
  }

  const pending = sources.filter((s) => s.status === 'pending').length
  const errors = sources.filter((s) => s.status === 'error').length
  const warnings = sources.filter((s) => s.status === 'ok' && s.warning).length
  const issues = [errors > 0 && `${errors} failed`, warnings > 0 && `${warnings} warning${warnings > 1 ? 's' : ''}`]
    .filter(Boolean)
    .join(', ')
  // Visually hidden; the colored bar segments carry this at a glance, but screen readers still need it.
  const summary =
    pending > 0 ? `Searching ${sources.length - pending}/${sources.length}…` : `${sources.length} sources${issues ? ` · ${issues}` : ''}`

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex gap-0.5 h-1.5 cursor-pointer group"
        aria-expanded={open}
        aria-label={`${summary} — click for details`}
      >
        {sorted.map((s) => (
          <div
            key={s.id}
            className={`flex-1 rounded-full transition-[background-color,opacity] duration-500 group-hover:opacity-80 ${segmentColor(s, matchedCounts.get(s.id) ?? 0)} ${
              disabled.has(s.id) ? 'opacity-30' : ''
            }`}
            title={segmentTitle(s, matchedCounts.get(s.id) ?? 0)}
          />
        ))}
      </button>

      {open && (
        <ul className="flex flex-wrap gap-1.5" role="group" aria-label="Store filter">
          {filterable.length > 1 && (
            <li>
              <button
                type="button"
                aria-pressed={disabled.size === 0}
                title={disabled.size > 0 ? 'Show results from all stores' : 'Hide results from all stores'}
                onClick={() => onDisabledChange(disabled.size > 0 ? new Set() : new Set(filterable.map((s) => s.id)))}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs border font-medium transition cursor-pointer ${
                  disabled.size === 0
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                    : 'border-gray-200 bg-white text-gray-500 hover:border-indigo-300'
                }`}
              >
                All
              </button>
            </li>
          )}
          {sorted.map((s) => {
            const matchedCount = matchedCounts.get(s.id) ?? 0
            const degraded = s.status === 'ok' && !!s.warning
            // Ordinary success stays icon-free (color says "fine"); warning/error keep a glyph so
            // those rare, important states don't rely on color alone (color-blind accessibility).
            const inner = (
              <>
                {s.status === 'pending' ? (
                  <span className="inline-block w-2.5 h-2.5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                ) : degraded ? (
                  <span>⚠</span>
                ) : s.status === 'error' ? (
                  <span>✕</span>
                ) : null}
                {s.name}
                {/* A zero count adds nothing the gray color doesn't already say, so it's dropped entirely. */}
                {s.status === 'ok' && matchedCount > 0 && <span className="opacity-60">· {matchedCount}</span>}
              </>
            )

            if (s.status === 'ok' && matchedCount > 0) {
              const off = disabled.has(s.id)
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-pressed={!off}
                    title={off ? `${s.name}: hidden — click to show` : `${segmentTitle(s, matchedCount)} — click to hide`}
                    onClick={() => toggle(s.id)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs border transition cursor-pointer ${
                      off
                        ? 'border-gray-200 bg-white text-gray-400 hover:border-emerald-300'
                        : degraded
                          ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {inner}
                  </button>
                </li>
              )
            }

            // Pending, failed, or no-matching-offer sources contribute nothing to filter — shown dimmed, not clickable.
            return (
              <li
                key={s.id}
                title={segmentTitle(s, matchedCount)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs border ${
                  s.status === 'pending'
                    ? 'border-gray-200 bg-white text-gray-400'
                    : s.status === 'ok'
                      ? 'border-gray-200 bg-gray-50 text-gray-400 opacity-70'
                      : 'border-red-200 bg-red-50 text-red-600 opacity-70'
                }`}
              >
                {inner}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
