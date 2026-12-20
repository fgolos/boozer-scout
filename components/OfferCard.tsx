import { formatVolume } from '@/lib/normalize'
import { formatEur, heatColor, priceHeat, type RankedOffer, type RankOptions } from '@/lib/scoring'
import { getStore } from '@/lib/stores'
import type { PickupLocation } from '@/lib/types'

type Props = {
  offer: RankedOffer
  onlineOption?: RankedOffer
  rank?: number
  options: RankOptions
  range: { min: number; max: number } | null
  barMax: number | null
  onDismiss?: (offer: RankedOffer) => void
  onHideWord?: (word: string) => void
  getHideWordCount: (word: string) => number
  onAddToBasket?: (offer: RankedOffer) => void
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

export function shippingLabel(o: RankedOffer, includeShipping = false): string {
  if (o.fulfilment === 'store') return 'in store'
  if (o.fulfilment === 'pickup') {
    const fee = getStore(o.storeId).shipping.pickup?.fee ?? 0
    return `${feeText(fee)} pickup${includeShipping && fee > 0 ? ' included' : ''}`
  }
  if (o.shipping === 0) return 'free delivery'
  const fee = `${o.shippingEstimated ? '~' : ''}${formatEur(o.shipping)}`
  const label = includeShipping ? `${fee} delivery included` : `+ ${fee} delivery`
  return `${label}${o.shippingEstimated ? ' (est.)' : ''}`
}

export const fulfilmentIcon = (channel: 'store' | 'pickup' | 'delivery') => (channel === 'store' ? '🏪' : channel === 'pickup' ? '🏬' : '🚚')

function Thumbnail({ imageUrl }: { imageUrl: string | null }) {
  if (!imageUrl) return <span className="text-2xl">🍾</span>
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={imageUrl} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />
}

export function ExternalLinkIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="relative top-px inline-block h-3 w-3 align-baseline">
      <path d="M6 3H3v10h10v-3M9 2h5v5M7 9l7-7" />
    </svg>
  )
}

/** Renders a title with each word individually, plainly clickable to hide all results whose title contains that word. */
function TitleWords({ title, onHideWord, getHideWordCount }: { title: string } & Pick<Props, 'onHideWord' | 'getHideWordCount'>) {
  if (!onHideWord) return <>{title}</>
  return (
    <>
      {title.split(/(\s+)/).map((token, i) => {
        const keyword = token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
        if (!keyword) return token
        const count = getHideWordCount(keyword)
        return (
          <span
            key={i}
            role="button"
            title={`Hide ${count} ${count === 1 ? 'result' : 'results'} containing "${keyword}" in this search`}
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

export function FulfilmentBadges({ offer: o, includeShipping = false }: { offer: RankedOffer; includeShipping?: boolean }) {
  const pickupFee = getStore(o.storeId).shipping.pickup?.fee ?? 0
  return (
    <>
      <Badge tone={o.fulfilment === 'pickup' ? 'green' : 'gray'}>
        {fulfilmentIcon(o.fulfilment)} {shippingLabel(o, includeShipping)}
      </Badge>
      {o.shelfPriceEstimate && <Badge tone="amber">shelf-price estimate</Badge>}
      {o.fulfilment === 'pickup' && o.deliveryCost > 0 && (
        <Badge>or 🚚 +{formatEur(o.deliveryCost)} delivery</Badge>
      )}
      {o.fulfilment === 'delivery' && o.pickupHere && (
        <Badge tone="green">🏬 {feeText(pickupFee)} pickup</Badge>
      )}
      {o.pickupElsewhere.length > 0 && (
        <Badge>🏬 {feeText(pickupFee)} pickup only in {o.pickupElsewhere.join(', ')}</Badge>
      )}
    </>
  )
}

export default function OfferCard({
  offer: o,
  onlineOption,
  rank,
  options,
  range,
  barMax,
  onDismiss,
  onHideWord,
  getHideWordCount,
  onAddToBasket,
}: Props) {
  const perL = options.includeShipping ? o.effectivePerL : o.shelfPerL
  const bottleTotal = options.includeShipping ? o.effectiveTotal : o.price
  const packageSize = o.volumeL == null && o.packCount > 1
    ? `${o.packCount}-pack`
    : formatVolume(o.volumeL, o.packCount)
  const color = heatColor(priceHeat(perL, range))
  const width = perL != null && barMax ? Math.max(6, (perL / barMax) * 100) : 0
  const homepage = getStore(o.storeId).homepage
  const destination = o.url || homepage
  // Older cached Pricelio offers contain retailer search URLs without destination metadata.
  const destinationKind = o.url ? (o.urlKind ?? (o.sourceId === 'pricelio' ? 'search' : 'product')) : 'website'
  const destinationLabel = destinationKind === 'product' ? 'product page' : destinationKind === 'search' ? 'search results' : 'website'
  const linkLabel = `Open ${o.storeName} ${destinationLabel} (opens in a new tab)`
  const observedAt = o.updatedAt && Number.isFinite(Date.parse(o.updatedAt))
    ? new Date(o.updatedAt).toLocaleString()
    : null

  return (
    <article
      className={`bg-white rounded-xl border border-gray-200 px-3 py-2.5 shadow-sm flex gap-3 ${o.inStock ? '' : 'opacity-60'}`}
    >
      <div className="relative shrink-0 w-14 h-14 rounded-lg bg-gray-50 overflow-hidden">
        {destination ? (
          <a href={destination} target="_blank" rel="noopener noreferrer" aria-label={linkLabel} title={linkLabel} className="w-full h-full flex items-center justify-center">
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-[3.75rem] flex items-center">
            {destination ? (
              <a href={destination} target="_blank" rel="noopener noreferrer" aria-label={linkLabel} title={linkLabel} className="min-w-0 break-words text-xs font-semibold text-indigo-600 hover:underline">
                {o.storeName}
                {destinationKind !== 'product' && <span className="font-normal"> · {destinationKind === 'search' ? 'search' : 'website'}</span>}
                {' '}<ExternalLinkIcon />
              </a>
            ) : (
              <div className="text-xs font-semibold text-gray-600">{o.storeName}</div>
            )}
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            {!o.inStock && <Badge tone="red">out of stock</Badge>}
            {onAddToBasket && (
              <button
                type="button"
                onClick={() => onAddToBasket(o)}
                title="Add with this size and store selected"
                aria-label={`Add ${o.title} from ${o.storeName} to basket`}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-indigo-50 hover:text-indigo-700 focus-visible:bg-indigo-50 focus-visible:text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                  <path d="M2.5 4h2l2.25 11.25a1.5 1.5 0 0 0 1.47 1.21h8.34a1.5 1.5 0 0 0 1.45-1.11L19.5 8H5.2" />
                  <circle cx="8.5" cy="19.5" r="1" />
                  <circle cx="17" cy="19.5" r="1" />
                </svg>
              </button>
            )}
            {onDismiss && (
              <button
                type="button"
                onClick={() => onDismiss(o)}
                title="Hide this result"
                aria-label="Hide this result"
                className="shrink-0 w-5 h-5 flex items-center justify-center rounded-full text-gray-300 leading-[21px] transition-colors hover:text-red-600 focus-visible:text-red-600 focus-visible:outline-none"
              >
                <span className="-translate-y-px">✕</span>
              </button>
            )}
          </div>
        </div>

        <div className="break-words text-sm font-medium text-gray-900">
          <TitleWords title={o.title} onHideWord={onHideWord} getHideWordCount={getHideWordCount} />
        </div>
        {o.provenanceUrl && (
          <p className="mt-0.5 text-[11px] text-gray-500">
            <a href={o.provenanceUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">
              SmartAkcija observation
            </a>
            {observedAt && ` · observed ${observedAt}`}
          </p>
        )}
        {onlineOption && (onlineOption.sourceId !== o.sourceId || onlineOption.url !== o.url || onlineOption.provenanceUrl !== o.provenanceUrl || onlineOption.updatedAt !== o.updatedAt) && (
          <p className="mt-0.5 text-[11px] text-gray-500">
            Online option{onlineOption.sourceId !== o.sourceId && ` · in-store source: ${o.sourceId} · online source: ${onlineOption.sourceId}`}
            {onlineOption.url && onlineOption.url !== o.url && (
              <> · <a href={onlineOption.url} target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">Online offer</a></>
            )}
            {onlineOption.provenanceUrl && onlineOption.provenanceUrl !== o.provenanceUrl && (
              <> · <a href={onlineOption.provenanceUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-500 hover:underline">Online observation</a></>
            )}
            {onlineOption.updatedAt && onlineOption.updatedAt !== o.updatedAt && Number.isFinite(Date.parse(onlineOption.updatedAt)) &&
              ` · observed ${new Date(onlineOption.updatedAt).toLocaleString()}`}
          </p>
        )}

        {/* Hero row: €/L is the primary number (what you compare bottles by); €/bottle is secondary context. */}
        <div className="mt-1.5 flex items-baseline gap-x-2 gap-y-1 flex-wrap">
          <div className="flex items-baseline gap-0.5" style={{ color }}>
            <span className="text-2xl font-extrabold font-mono leading-none">{perL != null ? formatEur(perL) : '€?'}</span>
            <span className="text-xs font-bold">/L</span>
          </div>
          <div className="text-sm font-mono leading-tight">
            <span className="whitespace-nowrap">
              <span className="text-lg font-semibold text-gray-900">{formatEur(bottleTotal)}</span>
              <span className="font-sans text-gray-600">
                /{packageSize}
                {o.abv != null && (
                  <>
                    {' · '}{o.abv}%
                    <span className="sr-only"> ABV</span>
                  </>
                )}
              </span>
            </span>
            {o.regularPrice != null && (
              <span className="ml-1.5 line-through text-gray-400">
                {formatEur(o.regularPrice + (options.includeShipping ? o.shipping : 0))}
              </span>
            )}
          </div>
        </div>

        <div className="mt-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${width}%`, backgroundColor: color }} />
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          <FulfilmentBadges offer={o} includeShipping={options.includeShipping} />
          {onlineOption && <FulfilmentBadges offer={onlineOption} />}
          {o.discountPct != null && <Badge tone="red">−{o.discountPct}%</Badge>}
          {o.freeShippingFrom != null && o.shipping > 0 && (
            <Badge tone="amber">free delivery from {formatEur(o.freeShippingFrom)}</Badge>
          )}
          {o.belowMinOrder != null && <Badge tone="amber">min. order {formatEur(o.belowMinOrder)}</Badge>}
          {onlineOption?.freeShippingFrom != null && onlineOption.shipping > 0 && (
            <Badge tone="amber">online free delivery from {formatEur(onlineOption.freeShippingFrom)}</Badge>
          )}
          {onlineOption?.belowMinOrder != null && <Badge tone="amber">online min. order {formatEur(onlineOption.belowMinOrder)}</Badge>}
        </div>
      </div>
    </article>
  )
}
