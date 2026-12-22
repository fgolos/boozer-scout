export type Channel = 'online' | 'offline'

export type Offer = {
  storeId: string
  storeName: string
  sourceId: string
  title: string
  url: string | null
  urlKind?: 'product' | 'search' | 'website'
  imageUrl: string | null
  price: number
  regularPrice: number | null
  volumeL: number | null
  packCount: number
  abv: number | null
  inStock: boolean
  channel: Channel
  updatedAt: string | null
  originalChannel?: Channel
  shelfPriceEstimate?: boolean
  provenanceUrl?: string
  validUntil?: string | null
  promotional?: boolean
  shelfPriceEstimateEligible?: boolean
  ean?: string | null
  /** Source-native product identifier (e.g. a Pricelio product UUID), used for health-check identity. */
  sourceProductId?: string
}

export type PickupLocation = {
  city: string
  /** Street address when there is a single pickup point in the city. */
  address?: string
  /** Number of pickup points when there are many (e.g. a chain's stores). */
  count?: number
}

export type PickupPolicy = {
  fee: number
  minOrder: number | null
  locations: PickupLocation[]
  listUrl?: string
}

export type ShippingPolicy = {
  deliveryFee: number | null
  freeOver: number | null
  minOrder: number | null
  smallBasket?: { under: number; fee: number }
  pickup?: PickupPolicy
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
  /** Set when the result is degraded but not an error (e.g. a proxy fallback kicked in). */
  warning?: string
  cached: boolean
  fetchedAt: string
  durationMs: number
}

export type SearchStreamEvent =
  | { type: 'start'; query: string; sources: { id: string; name: string }[] }
  | ({ type: 'source' } & SourceResult)
  | { type: 'done' }

export type BasketLineItem = {
  query: string
  title: string
  price: number
  quantity: number
  lineTotal: number
  url: string | null
  urlKind?: 'product' | 'search' | 'website'
  volumeL: number | null
  packCount: number
  originalChannel?: Channel
  shelfPriceEstimate?: boolean
}

export type BasketStoreAllocation = {
  storeId: string
  storeName: string
  homepage: string
  channel: Channel
  items: BasketLineItem[]
  subtotal: number
  fee: number
  /** 'store' = walk-in offline purchase (no delivery concept, no fee ever). */
  feeMode: 'pickup' | 'delivery' | 'store'
  total: number
}

export type BasketPlan = {
  allocations: BasketStoreAllocation[]
  total: number
  storeCount: number
}
