import { parseAbv, parseSize } from '../normalize'
import { getStore } from '../stores'
import type { Offer } from '../types'
import { absoluteUrl, fetchJson, type SourceAdapter } from './http'

type ShopifySuggest = {
  resources: {
    results: {
      products?: {
        title: string
        url: string
        image?: string | null
        price: string
        compare_at_price_max?: string
        available: boolean
      }[]
    }
  }
}

const BASE = 'https://gerimas.lt'

export function parseGerimas(json: ShopifySuggest): Offer[] {
  const store = getStore('gerimas')
  return (json.resources.results.products ?? []).flatMap((p) => {
    const price = Number(p.price)
    if (!Number.isFinite(price) || price <= 0) return []
    const compare = Number(p.compare_at_price_max ?? 0)
    const size = parseSize(p.title)
    return [
      {
        storeId: 'gerimas',
        storeName: store.name,
        sourceId: 'gerimas',
        title: p.title,
        url: absoluteUrl(p.url, BASE),
        urlKind: 'product',
        imageUrl: p.image ?? null,
        price,
        regularPrice: compare > price ? compare : null,
        volumeL: size?.volumeL ?? null,
        packCount: size?.packCount ?? 1,
        abv: parseAbv(p.title),
        inStock: p.available,
        channel: 'online' as const,
        updatedAt: null,
      },
    ]
  })
}

export const gerimas: SourceAdapter = {
  id: 'gerimas',
  name: getStore('gerimas').name,
  async search(query, signal) {
    const url = `${BASE}/search/suggest.json?q=${encodeURIComponent(query)}&resources[type]=product&resources[limit]=10`
    return parseGerimas(await fetchJson<ShopifySuggest>(url, signal))
  },
}
