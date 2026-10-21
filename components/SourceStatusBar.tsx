import type { SourceState } from '@/lib/useSearchStream'

export default function SourceStatusBar({ sources }: { sources: SourceState[] }) {
  if (sources.length === 0) return null
  const done = sources.filter((s) => s.status !== 'pending').length
  return (
    <div className="space-y-1.5">
      <div className="h-1 rounded-full bg-gray-200 overflow-hidden">
        <div
          className="h-full bg-indigo-500 transition-all duration-500"
          style={{ width: `${(done / sources.length) * 100}%` }}
        />
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {sources.map((s) => {
          const degraded = s.status === 'ok' && !!s.warning
          return (
            <li
              key={s.id}
              title={
                s.status === 'error'
                  ? `${s.name}: ${s.error}`
                  : degraded
                    ? `${s.name}: ${s.count} results in ${s.durationMs} ms — ${s.warning}`
                    : s.status === 'ok'
                      ? `${s.name}: ${s.count} results${s.cached ? ' (cached)' : ''} in ${s.durationMs} ms`
                      : `${s.name}: searching…`
              }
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
    </div>
  )
}
