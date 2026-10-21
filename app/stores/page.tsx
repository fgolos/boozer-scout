import type { Metadata } from 'next'
import PageHeader from '@/components/PageHeader'
import { pickupPlace } from '@/components/OfferCard'
import { ESTIMATED_DELIVERY_FEE, formatEur } from '@/lib/scoring'
import { SOURCES } from '@/lib/sources'
import { STORES } from '@/lib/stores'

export const metadata: Metadata = { title: 'Stores' }

export default function StoresPage() {
  return (
    <div className="min-h-screen">
      <PageHeader title="Stores" />
      <main className="max-w-2xl mx-auto px-4 pt-5 pb-16 space-y-5">
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">Delivery terms used for ranking</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.values(STORES).map((s) => (
              <article key={s.id} className="bg-white rounded-xl border border-gray-200 px-4 py-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <a href={s.homepage} target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-600 hover:underline">
                    {s.name}
                  </a>
                  <span className="text-xs text-gray-400">{s.channels.map((c) => (c === 'online' ? '🚚' : '🏪')).join(' ')}</span>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-sm">
                  <dt className="text-gray-500">Delivery</dt>
                  <dd className="font-mono">{s.shipping.deliveryFee != null ? formatEur(s.shipping.deliveryFee) : `~${formatEur(ESTIMATED_DELIVERY_FEE)} (est.)`}</dd>
                  <dt className="text-gray-500">Free over</dt>
                  <dd className="font-mono">{s.shipping.freeOver != null ? formatEur(s.shipping.freeOver) : '—'}</dd>
                  <dt className="text-gray-500">Min. order</dt>
                  <dd className="font-mono">{s.shipping.minOrder != null ? formatEur(s.shipping.minOrder) : '—'}</dd>
                  {s.shipping.smallBasket && (
                    <>
                      <dt className="text-gray-500">Small basket</dt>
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
                        <ul className="text-xs text-gray-600">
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
                {s.shipping.notes && <p className="mt-2 text-xs text-gray-400">{s.shipping.notes}</p>}
                {s.shipping.source && (
                  <a href={s.shipping.source} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-500 hover:underline">
                    source ↗
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-400">Data sources searched</h2>
          <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 shadow-sm text-sm">
            {SOURCES.map((s) => (
              <li key={s.id} className="px-4 py-2 flex justify-between">
                <span>{s.name}</span>
                <span className="text-gray-400 font-mono text-xs">{s.id}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-400">
            Pricelio aggregates the big chains (Maxima/Barbora, Iki, Intermarket, Promo Cash&amp;Carry…) including in-store
            prices. Results are cached for 12 h (set <code>CACHE_TTL_HOURS</code> to change). Pricelio and Bottlery are
            routed through a residential proxy to get past a Cloudflare rule that blocks cloud IPs.
          </p>
        </section>
      </main>
    </div>
  )
}
