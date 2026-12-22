import type { Metadata } from 'next'
import PageHeader from '@/components/PageHeader'
import { pickupPlace } from '@/components/OfferCard'
import { ESTIMATED_DELIVERY_FEE } from '@/lib/fulfilment'
import { formatEur } from '@/lib/scoring'
import { SOURCES } from '@/lib/sources'
import { STORES } from '@/lib/stores'

export const metadata: Metadata = { title: 'Stores' }

const compareNames = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'base' })

export default function StoresPage() {
  const stores = Object.values(STORES).sort((a, b) => compareNames(a.name, b.name))
  const sources = [...SOURCES].sort((a, b) => compareNames(a.name, b.name))

  return (
    <div className="min-h-screen">
      <PageHeader title="Stores" />
      <main className="max-w-2xl mx-auto px-2 pt-5 pb-16 space-y-5">
        <section className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <h2 className="font-semibold">Shelf-price estimates</h2>
          <p className="mt-1">
            When a retailer has verified physical stores but Boozer Scout has no matching shelf observation, its online
            catalogue price is also treated as an estimate for a walk-in purchase. Actual shelf prices take precedence;
            online offers remain separate, and explicitly online-only offers are not converted. This is a personal
            shopping assumption, not a price or branch-stock guarantee. Pickup points or warehouses alone do not count
            as evidence of physical retail availability.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">Delivery terms used for ranking</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {stores.map((s) => (
              <article key={s.id} className="flex h-full flex-col bg-white rounded-xl border border-gray-200 px-4 py-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <a href={s.homepage} target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-600 hover:underline">
                    {s.name}
                  </a>
                  <span className="text-xs text-gray-400">{s.channels.map((c) => (c === 'online' ? '🚚' : '🏪')).join(' ')}</span>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-sm [&>dd]:text-right">
                  <dt className="text-gray-500">Delivery</dt>
                  <dd className="font-mono">{!s.channels.includes('online') ? '—' : s.shipping.deliveryFee != null ? formatEur(s.shipping.deliveryFee) : `~${formatEur(ESTIMATED_DELIVERY_FEE)} (est.)`}</dd>
                  <dt className="text-gray-500">Free over</dt>
                  <dd className="font-mono">{s.shipping.freeOver != null ? formatEur(s.shipping.freeOver) : '—'}</dd>
                  <dt className="text-gray-500">Min. order</dt>
                  <dd className="font-mono">{s.shipping.minOrder != null ? formatEur(s.shipping.minOrder) : '—'}</dd>
                  {s.shipping.smallBasket && (
                    <>
                      <dt className="text-gray-500">Small order</dt>
                      <dd className="font-mono">
                        +{formatEur(s.shipping.smallBasket.fee)} &lt; {formatEur(s.shipping.smallBasket.under)}
                      </dd>
                    </>
                  )}
                  <dt className="text-gray-500">Pickup</dt>
                  <dd>
                    {s.shipping.pickup ? (
                      <>
                        <span className="font-mono">
                          {s.shipping.pickup.fee === 0 ? 'free' : formatEur(s.shipping.pickup.fee)}
                          {s.shipping.pickup.minOrder != null && ` from ${formatEur(s.shipping.pickup.minOrder)}`}
                        </span>
                        <ul className="text-right text-xs text-gray-600">
                          {s.shipping.pickup.locations.map((l) => (
                            <li key={l.city}>📍 {pickupPlace(l)}</li>
                          ))}
                        </ul>
                      </>
                    ) : (
                      '—'
                    )}
                  </dd>
                </dl>
                {s.shipping.notes && <p className="mt-auto pt-2 text-xs text-gray-400">{s.shipping.notes}</p>}
                {s.shipping.source && (
                  <a href={s.shipping.source} target="_blank" rel="noopener noreferrer" className={`self-start pt-2 text-xs text-indigo-500 hover:underline ${s.shipping.notes ? '' : 'mt-auto'}`}>
                    Delivery terms ↗
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">Data sources searched</h2>
          <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 shadow-sm text-sm">
            {sources.map((s) => (
              <li key={s.id} className="px-4 py-2">
                {s.name}
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-400">
            Pricelio aggregates the big chains (Maxima/Barbora, Iki, Intermarket, Promo Cash&amp;Carry…) including in-store
            prices. Prices may be cached for up to 12 hours. Use “Refresh prices” on the search page to check again.
            Confirm current prices, availability and delivery terms with the retailer before buying.
          </p>
        </section>
      </main>
    </div>
  )
}
