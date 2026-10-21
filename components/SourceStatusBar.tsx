'use client'

import { useState } from 'react'
import type { SourceState } from '@/lib/useSearchStream'

const segmentColor = (s: SourceState) => {
  if (s.status === 'pending') return 'bg-gray-200 animate-pulse'
  if (s.status === 'error') return 'bg-red-400'
  if (s.status === 'ok' && s.warning) return 'bg-amber-400'
  return 'bg-emerald-400'
}

const segmentTitle = (s: SourceState) =>
  s.status === 'error'
    ? `${s.name}: ${s.error}`
    : s.status === 'ok' && s.warning
      ? `${s.name}: ${s.count} results — ${s.warning}`
      : s.status === 'ok'
        ? `${s.name}: ${s.count} results${s.cached ? ' (cached)' : ''}`
        : `${s.name}: searching…`

export default function SourceStatusBar({ sources }: { sources: SourceState[] }) {
  const [expanded, setExpanded] = useState(false)
  if (sources.length === 0) return null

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
        aria-expanded={expanded}
        aria-label={`${summary} — click for details`}
      >
        {sources.map((s) => (
          <div
            key={s.id}
            className={`flex-1 rounded-full transition-[background-color,opacity] duration-500 group-hover:opacity-80 ${segmentColor(s)}`}
            title={segmentTitle(s)}
          />
        ))}
      </button>

      {expanded && (
        <ul className="flex flex-wrap gap-1.5">
          {sources.map((s) => {
            const degraded = s.status === 'ok' && !!s.warning
            return (
              <li
                key={s.id}
                title={segmentTitle(s)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs border ${
                  s.status === 'pending'
                    ? 'border-gray-200 bg-white text-gray-400'
                    : degraded
                      ? 'border-amber-200 bg-amber-50 text-amber-700'
                      : s.status === 'ok'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-red-200 bg-red-50 text-red-600'
                }`}
              >
                {s.status === 'pending' ? (
                  <span className="inline-block w-2.5 h-2.5 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" />
                ) : degraded ? (
                  <span>⚠</span>
                ) : s.status === 'ok' ? (
                  <span>✓</span>
                ) : (
                  <span>✕</span>
                )}
                {s.name}
                {s.status === 'ok' && <span className="opacity-60">{s.count}</span>}
                {s.cached && <span title="from cache">💾</span>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
