export type BasketListItem = {
  id: string
  query: string
  /** Single allowed bottle size; unrestricted when neither size field is set. */
  volumeL?: number | null
  /** Alternative allowed bottle sizes; absent for legacy and single-size entries. */
  volumeLs?: number[]
  /** When set, only offers from this retailer are considered. */
  storeId?: string
  /** Number of bottles (or packs for multipack offers); absent means one for older baskets. */
  quantity?: number
}

export const BASKET_KEY = 'boozer-scout:basket'

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)

const sameQuery = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

type BasketSizeConstraints = { volumeL: number } | { volumeLs: number[] }
export type BasketItemConstraints = ({ storeId?: string } & BasketSizeConstraints) | null
export type BasketItemChange = 'added' | 'unchanged' | 'updated'

export function basketVolumes(item: Pick<BasketListItem, 'volumeL' | 'volumeLs'>): number[] {
  return [...new Set(item.volumeLs ?? (item.volumeL == null ? [] : [item.volumeL]))].sort((a, b) => a - b)
}

export function basketSizeConstraints(volumes: number[]): BasketSizeConstraints | null {
  const sizes = basketVolumes({ volumeLs: volumes })
  if (sizes.length === 0) return null
  return sizes.length === 1 ? { volumeL: sizes[0] } : { volumeLs: sizes }
}

/** Adds a query or sets its store and size constraints, preserving existing quantity and identity. */
export function setBasketItem(
  list: BasketListItem[],
  query: string,
  constraints: BasketItemConstraints = null,
): { items: BasketListItem[]; change: BasketItemChange } {
  const trimmed = query.trim()
  if (trimmed.length < 2) return { items: list, change: 'unchanged' }
  const volumes = basketVolumes(constraints ?? {})
  const sizeConstraints = basketSizeConstraints(volumes)
  const existingIndex = list.findIndex((i) => sameQuery(i.query, trimmed))
  if (existingIndex >= 0) {
    const existing = list[existingIndex]
    const existingVolumes = basketVolumes(existing)
    if (
      existing.storeId === (constraints?.storeId ?? undefined) &&
      existingVolumes.length === volumes.length && existingVolumes.every((size, index) => size === volumes[index])
    ) {
      return { items: list, change: 'unchanged' }
    }
    const items = list.map((item, index) => {
      if (index !== existingIndex) return item
      const next = { ...item }
      if (constraints?.storeId) next.storeId = constraints.storeId
      else delete next.storeId
      delete next.volumeL
      delete next.volumeLs
      return { ...next, ...sizeConstraints }
    })
    return { items, change: 'updated' }
  }
  return {
    items: [...list, {
      id: newId(),
      query: trimmed,
      ...sizeConstraints,
      ...(constraints?.storeId ? { storeId: constraints.storeId } : {}),
    }],
    change: 'added',
  }
}

export function removeBasketItem(list: BasketListItem[], id: string): BasketListItem[] {
  return list.filter((i) => i.id !== id)
}

export function loadBasket(): BasketListItem[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BASKET_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((i): i is BasketListItem =>
      typeof i?.id === 'string' && typeof i?.query === 'string' &&
      (i.volumeL == null || (typeof i.volumeL === 'number' && Number.isFinite(i.volumeL) && i.volumeL > 0)) &&
      (i.volumeLs === undefined || (
        i.volumeL == null && Array.isArray(i.volumeLs) && i.volumeLs.length > 0 &&
        i.volumeLs.every((v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0)
      )) &&
      (i.storeId === undefined || (typeof i.storeId === 'string' && i.storeId.length > 0)) &&
      (i.quantity === undefined || (Number.isSafeInteger(i.quantity) && i.quantity >= 1)),
    ) : []
  } catch {
    return []
  }
}

export function saveBasket(list: BasketListItem[]): void {
  window.localStorage.setItem(BASKET_KEY, JSON.stringify(list))
}
