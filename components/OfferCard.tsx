import { formatVolume } from '@/lib/normalize'
import { formatEur, heatColor, priceHeat, type RankedOffer, type RankOptions } from '@/lib/scoring'
import { getStore } from '@/lib/stores'
import type { PickupLocation } from '@/lib/types'

type Props = {
  offer: RankedOffer
  rank?: number
  options: RankOptions
  range: { min: number; max: number } | null
  barMax: number | null
  muted?: boolean
  onDismiss?: (offer: RankedOffer) => void
  onHideWord?: (word: string) => void
}

export function Badge({ children, tone = 'gray' }: { children: React.ReactNode; tone?: 'gray' | 'green' | 'amber' | 'red' | 'indigo' }) {
  const tones = {
    gray: 'bg-gray-100 text-gray-600',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-600',
    indigo: 'bg-indigo-50 text-indigo-700',
  }
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium ${tones[tone]}`}>{children}</span>
}

export function pickupPlace(l: PickupLocation): string {
  if (l.address) return `${l.city}, ${l.address}`
  if (l.count && l.count > 1) return `${l.count} points in ${l.city}`
  return l.city
}

const feeText = (fee: number) => (fee === 0 ? 'free' : formatEur(fee))

export function shippingLabel(o: RankedOffer): string {
  if (o.fulfilment === 'store') return 'in store'
  if (o.fulfilment === 'pickup') {
    const fee = getStore(o.storeId).shipping.pickup?.fee ?? 0
    return `${feeText(fee)} pickup · ${o.pickupHere ? pickupPlace(o.pickupHere) : ''}`
  }
  if (o.shipping === 0) return 'free delivery'
  if (o.shippingEstimated) return `+ ~${formatEur(o.shipping)} delivery (est.)`
  return `+ ${formatEur(o.shipping)} delivery`
}

const fulfilmentIcon = (o: RankedOffer) => (o.fulfilment === 'store' ? '🏪' : o.fulfilment === 'pickup' ? '🏬' : '🚚')

function Thumbnail({ imageUrl }: { imageUrl: string | null }) {
  if (!imageUrl) return <span className="text-2xl">🍾</span>
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={imageUrl} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />
}

/** Renders a title with each word individually, plainly clickable to hide all results whose title contains that word. */
function TitleWords({ title, onHideWord }: { title: string; onHideWord?: (word: string) => void }) {
  if (!onHideWord) return <>{title}</>
  return (
    <>
      {title.split(/(\s+)/).map((token, i) => {
        const keyword = token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
        if (!keyword) return token
        return (
          <span
            key={i}
            role="button"
            title={`Hide all "${keyword}" results in this search`}
            onClick={() => onHideWord(keyword)}
            className="rounded hover:bg-red-50 hover:text-red-700 cursor-pointer"
          >
            {token}
          </span>
        )
      })}
    </>
  )
}

export function FulfilmentBadges({ offer: o }: { offer: RankedOffer }) {
  const pickupFee = getStore(o.storeId).shipping.pickup?.fee ?? 0
  return (
    <>
      <Badge tone={o.fulfilment === 'pickup' ? 'green' : 'gray'}>
        {fulfilmentIcon(o)} {shippingLabel(o)}
      </Badge>
      {o.fulfilment === 'pickup' && o.deliveryCost > 0 && (
        <Badge>or 🚚 +{formatEur(o.deliveryCost)} delivery</Badge>
      )}
      {o.fulfilment === 'delivery' && o.pickupHere && (
        <Badge tone="green">🏬 {feeText(pickupFee)} pickup · {pickupPlace(o.pickupHere)}</Badge>
      )}
      {o.pickupElsewhere.length > 0 && (
        <Badge>🏬 {feeText(pickupFee)} pickup only in {o.pickupElsewhere.join(', ')}</Badge>
      )}
    </>
  )
}

export default function OfferCard({ offer: o, rank, options, range, barMax, muted, onDismiss, onHideWord }: Props) {
  // The headline €/L and the "/bottle" total both follow the shelf-vs-incl.-delivery lens (FilterBar's
  // "Shelf price" / "+ Delivery" toggle), so the two numbers shown always describe the same scenario.
  const perL = options.includeShipping ? o.effectivePerL : o.shelfPerL
  const bottleTotal = options.includeShipping ? o.effectiveTotal : o.price
  const color = muted ? '#9ca3af' : heatColor(priceHeat(perL, range))
  const width = perL != null && barMax ? Math.max(6, (perL / barMax) * 100) : 0
  const homepage = getStore(o.storeId).homepage

  return (
    <article
      className={`bg-white rounded-xl border border-gray-200 px-3 py-2.5 shadow-sm flex gap-3 ${o.inStock ? '' : 'opacity-60'}`}
    >
      <div className="relative shrink-0 w-14 h-14 rounded-lg bg-gray-50 overflow-hidden">
        {o.url ? (
          <a href={o.url} title="Open product page" className="w-full h-full flex items-center justify-center">
            <Thumbnail imageUrl={o.imageUrl} />
          </a>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Thumbnail imageUrl={o.imageUrl} />
          </div>
        )}
        {rank != null && (
          <span className="absolute -top-0 -left-0 bg-indigo-600 text-white text-[10px] font-bold rounded-br-lg px-1.5">
            {rank}
          </span>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {homepage ? (
              <a href={homepage} className="text-xs font-semibold text-indigo-600 hover:underline">
                {o.storeName}
              </a>
            ) : (
              <div className="text-xs font-semibold text-indigo-600">{o.storeName}</div>
            )}
            <div className="text-sm font-medium text-gray-900 line-clamp-2">
              <TitleWords title={o.title} onHideWord={onHideWord} />
            </div>
          </div>
          {!o.inStock && <Badge tone="red">out of stock</Badge>}
          {onDismiss && (
            <button
              type="button"
              onClick={() => onDismiss(o)}
              title="Hide this result"
              aria-label="Hide this result"
              className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full text-gray-300 hover:text-gray-500 hover:bg-gray-100 transition"
            >
              ✕
            </button>
          )}
        </div>

        {/* Hero row: €/L is the primary number (what you compare bottles by); €/bottle is secondary context. */}
        <div className="mt-1.5 flex items-end gap-3 flex-wrap">
          <div className="flex items-baseline gap-0.5" style={{ color }}>
            <span className="text-2xl font-extrabold font-mono leading-none">{perL != null ? formatEur(perL) : '€?'}</span>
            <span className="text-xs font-bold">/L</span>
          </div>
          <div className="text-sm text-gray-500 font-mono leading-tight">
            {formatEur(bottleTotal)}
            <span className="font-sans text-gray-400"> / {formatVolume(o.volumeL, o.packCount)}</span>
            {o.regularPrice != null && <span className="ml-1.5 line-through text-gray-400">{formatEur(o.regularPrice)}</span>}
          </div>
        </div>

        <div className="mt-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${width}%`, backgroundColor: color }} />
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <Badge>{formatVolume(o.volumeL, o.packCount)}</Badge>
          {o.abv != null && <Badge>{o.abv}%</Badge>}
          <FulfilmentBadges offer={o} />
          {o.discountPct != null && <Badge tone="red">−{o.discountPct}%</Badge>}
          {o.toFreeShipping != null && o.shipping != null && o.shipping > 0 && (
            <Badge tone="amber">free delivery if +{formatEur(o.toFreeShipping)}</Badge>
          )}
          {o.belowMinOrder != null && <Badge tone="amber">min. order {formatEur(o.belowMinOrder)}</Badge>}
          {o.match.reason && <Badge>{o.match.reason}</Badge>}
          {o.sourceId !== o.storeId && <Badge>via {o.sourceId}</Badge>}
        </div>
      </div>
    </article>
  )
}
