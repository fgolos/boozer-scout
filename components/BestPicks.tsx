import { formatVolume } from '@/lib/normalize'
import { formatEur, type RankedOffer, type RankOptions } from '@/lib/scoring'
import { shippingLabel } from './OfferCard'

type Props = {
  bestValue: RankedOffer | null
  lowestTotal: RankedOffer | null
  runnerUpPerL: number | null
  options: RankOptions
}

export default function BestPicks({ bestValue, lowestTotal, runnerUpPerL, options }: Props) {
  if (!bestValue) return null
  const perL = options.includeShipping ? bestValue.effectivePerL : bestValue.shelfPerL
  const saving = perL != null && runnerUpPerL != null && runnerUpPerL > perL ? runnerUpPerL - perL : null
  const showLowest = lowestTotal && lowestTotal.key !== bestValue.key

  return (
    <section className={`grid gap-3 ${showLowest ? 'sm:grid-cols-[2fr_1fr]' : ''}`}>
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white p-4 shadow-md">
        <div className="absolute -right-6 -top-6 text-8xl opacity-10 select-none" aria-hidden>🏆</div>
        <div className="text-xs font-semibold uppercase tracking-wider text-indigo-100">Best value</div>
        <div className="mt-1 text-2xl font-bold">{bestValue.storeName}</div>
        <div className="text-sm text-indigo-100 line-clamp-1">{bestValue.title}</div>
        <div className="mt-3 flex items-end gap-4 flex-wrap">
          <div>
            <div className="text-3xl font-extrabold font-mono">{perL != null ? formatEur(perL) : '—'}</div>
            <div className="text-xs text-indigo-100">per litre{options.includeShipping ? ' incl. delivery' : ''}</div>
          </div>
          <div className="text-sm text-indigo-50">
            {formatEur(bestValue.price)} · {formatVolume(bestValue.volumeL, bestValue.packCount)}
            <br />
            {shippingLabel(bestValue)}
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3 flex-wrap">
          {bestValue.url && (
            <a
              href={bestValue.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-white text-indigo-700 font-semibold text-sm px-3 py-1.5 hover:bg-indigo-50"
            >
              Open in store ↗
            </a>
          )}
          {saving != null && saving >= 0.01 && (
            <span className="text-xs text-indigo-100">saves {formatEur(saving)}/L vs next best</span>
          )}
        </div>
      </div>

      {showLowest && (
        <div className="rounded-2xl bg-white border border-gray-200 p-4 shadow-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-gray-400">Cheapest bottle</div>
          <div className="mt-1 text-lg font-bold text-gray-900">{lowestTotal.storeName}</div>
          <div className="text-xs text-gray-500 line-clamp-2">{lowestTotal.title}</div>
          <div className="mt-2 text-2xl font-extrabold font-mono text-gray-900">
            {formatEur(options.includeShipping ? lowestTotal.effectiveTotal : lowestTotal.price)}
          </div>
          <div className="text-xs text-gray-400">
            {formatVolume(lowestTotal.volumeL, lowestTotal.packCount)} · {shippingLabel(lowestTotal)}
          </div>
          {lowestTotal.url && (
            <a href={lowestTotal.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm text-indigo-600 hover:underline">
              Open ↗
            </a>
          )}
        </div>
      )}
    </section>
  )
}
