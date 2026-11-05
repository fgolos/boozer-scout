export type BasketListItem = {
  id: string
  query: string
  /** Unset or null means any bottle size. */
  volumeL?: number | null
  /** When set, only offers from this retailer are considered. */
  storeId?: string
  /** Number of bottles (or packs for multipack offers); absent means one for older baskets. */
  quantity?: number
}

export const BASKET_KEY = 'boozer-scout:basket'

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)

const sameQuery = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export type BasketItemConstraints = { storeId: string; volumeL: number } | null
export type BasketItemChange = 'added' | 'unchanged' | 'updated'

/** Adds a query or sets its store and size constraints, preserving existing quantity and identity. */
export function setBasketItem(
  list: BasketListItem[],
  query: string,
  constraints: BasketItemConstraints = null,
): { items: BasketListItem[]; change: BasketItemChange } {
  const trimmed = query.trim()
  if (trimmed.length < 2) return { items: list, change: 'unchanged' }
  const existingIndex = list.findIndex((i) => sameQuery(i.query, trimmed))
  if (existingIndex >= 0) {
    const existing = list[existingIndex]
    if (
      existing.storeId === (constraints?.storeId ?? undefined) &&
      (existing.volumeL ?? null) === (constraints?.volumeL ?? null)
    ) {
      return { items: list, change: 'unchanged' }
    }
    const items = list.map((item, index) => {
      if (index !== existingIndex) return item
      const next = { ...item }
      if (constraints) {
        next.storeId = constraints.storeId
        next.volumeL = constraints.volumeL
      } else {
        delete next.storeId
        delete next.volumeL
      }
      return next
    })
    return { items, change: 'updated' }
  }
  return {
    items: [...list, {
      id: newId(),
      query: trimmed,
      ...(constraints ? { storeId: constraints.storeId, volumeL: constraints.volumeL } : {}),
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
