export type Channel = 'online' | 'offline'

export type Offer = {
  storeId: string
  storeName: string
  sourceId: string
  title: string
  url: string | null
  imageUrl: string | null
  price: number
  regularPrice: number | null
  volumeL: number | null
  packCount: number
  abv: number | null
  inStock: boolean
  channel: Channel
  updatedAt: string | null
}

export type ShippingPolicy = {
  deliveryFee: number | null
  freeOver: number | null
  minOrder: number | null
  smallBasket?: { under: number; fee: number }
  pickup: boolean
  notes?: string
  source?: string
}

export type StoreInfo = {
  id: string
  name: string
  homepage: string
  searchUrl?: (query: string) => string
  shipping: ShippingPolicy
  channels: Channel[]
}

export type SourceStatus = 'pending' | 'ok' | 'error'

export type SourceResult = {
  sourceId: string
  sourceName: string
  status: Exclude<SourceStatus, 'pending'>
  offers: Offer[]
  error?: string
  cached: boolean
  fetchedAt: string
  durationMs: number
}

export type SearchStreamEvent =
  | { type: 'start'; query: string; sources: { id: string; name: string }[] }
  | ({ type: 'source' } & SourceResult)
  | { type: 'done' }
