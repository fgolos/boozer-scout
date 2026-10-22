'use client'

import { sortHistory, type HistoryEntry } from '@/lib/history'

type Props = {
  history: HistoryEntry[]
  onSelect: (query: string) => void
  onTogglePin: (query: string) => void
  onRemove: (query: string) => void
}

export default function RecentSearches({ history, onSelect, onTogglePin, onRemove }: Props) {
  if (history.length === 0) return null
  const items = sortHistory(history).slice(0, 12)
  return (
    <section className="space-y-2">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">Recent & pinned</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((e) => (
          <div
            key={e.query}
            className="group flex items-center gap-2 bg-white rounded-xl border border-gray-200 px-3 py-2 shadow-sm hover:border-indigo-300 transition"
          >
            <button
              type="button"
              onClick={() => onTogglePin(e.query)}
              title={e.pinned ? 'Unpin' : 'Pin'}
              className={`text-sm ${e.pinned ? '' : 'grayscale opacity-30 group-hover:opacity-70'}`}
            >
              ⭐
            </button>
            <button type="button" onClick={() => onSelect(e.query)} className="flex-1 min-w-0 text-left">
              <div className="text-sm font-semibold text-gray-800 truncate">{e.query}</div>
              <div className="text-xs text-gray-400 truncate">
                {e.best
                  ? `${e.best.storeName} · €${e.best.price.toFixed(2)}${e.best.perL != null ? ` · €${e.best.perL.toFixed(2)}/L` : ''}`
                  : `searched ${e.count}×`}
              </div>
            </button>
            <button
              type="button"
              onClick={() => onRemove(e.query)}
              title="Remove"
              aria-label={`Remove "${e.query}" from recent and pinned searches`}
              className="shrink-0 flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 text-sm"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
