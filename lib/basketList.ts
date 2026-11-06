export type BasketListItem = {
  id: string
  query: string
  /** Legacy exact intent; existing entries are migrated to editable filters when loaded. */
  selection?: ExactBasketSelection
  /** Single allowed bottle size; unrestricted when neither size field is set. */
  volumeL?: number | null
  /** Alternative allowed bottle sizes; absent for legacy and single-size entries. */
  volumeLs?: number[]
  /** When set, only offers from this retailer are considered. */
  storeId?: string
  /** Number of bottles (or packs for multipack offers); absent means one for older baskets. */
  quantity?: number
}

export type BasketProductIdentity = {
  title: string
  volumeL: number | null
  packCount: number
  abv: number | null
}

export type ExactBasketSelection = {
  mode: 'exact'
  identity: BasketProductIdentity
  origin: { storeId: string; sourceId: string }
}

export const BASKET_KEY = 'boozer-scout:basket'

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)

const sameQuery = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

type BasketSizeConstraints = { volumeL: number } | { volumeLs: number[] }
export type BasketItemConstraints = { storeId?: string; volumeL?: number; volumeLs?: number[] } | null
export type BasketItemChange = 'added' | 'unchanged' | 'updated'

function validBasketSelection(selection: unknown): selection is ExactBasketSelection {
  if (!selection || typeof selection !== 'object') return false
  const candidate = selection as Partial<ExactBasketSelection>
  const identity = candidate.identity
  const origin = candidate.origin
  return candidate.mode === 'exact' &&
    !!identity &&
    typeof identity.title === 'string' && identity.title.trim().length > 0 &&
    (identity.volumeL === null || (typeof identity.volumeL === 'number' && Number.isFinite(identity.volumeL) && identity.volumeL > 0)) &&
    Number.isSafeInteger(identity.packCount) && identity.packCount >= 1 &&
    (identity.abv === null || (typeof identity.abv === 'number' && Number.isFinite(identity.abv) && identity.abv >= 0 && identity.abv <= 96)) &&
    !!origin &&
    typeof origin.storeId === 'string' && origin.storeId.length > 0 &&
    typeof origin.sourceId === 'string' && origin.sourceId.length > 0
}

export function basketVolumes(item: Pick<BasketListItem, 'volumeL' | 'volumeLs'>): number[] {
  return [...new Set(item.volumeLs ?? (item.volumeL == null ? [] : [item.volumeL]))].sort((a, b) => a - b)
}

export function basketSizeConstraints(volumes: number[]): BasketSizeConstraints | null {
  const sizes = basketVolumes({ volumeLs: volumes })
  if (sizes.length === 0) return null
  return sizes.length === 1 ? { volumeL: sizes[0] } : { volumeLs: sizes }
}

/** Adds or updates a flexible query, preserving the existing item id and quantity. */
export function setBasketItem(
  list: BasketListItem[],
  query: string,
  constraints: BasketItemConstraints = null,
): { items: BasketListItem[]; change: BasketItemChange } {
  const trimmed = query.trim()
  if (trimmed.length < 2) return { items: list, change: 'unchanged' }
  const effectiveConstraints = constraints
  const volumes = basketVolumes(constraints ?? {})
  const sizeConstraints = basketSizeConstraints(volumes)
  const existingIndex = list.findIndex((i) => sameQuery(i.query, trimmed))
  if (existingIndex >= 0) {
    const existing = list[existingIndex]
    const existingVolumes = basketVolumes(existing)
    if (
      existing.selection === undefined &&
      existing.storeId === (effectiveConstraints?.storeId ?? undefined) &&
      existingVolumes.length === volumes.length && existingVolumes.every((size, index) => size === volumes[index])
    ) {
      return { items: list, change: 'unchanged' }
    }
    const items = list.map((item, index) => {
      if (index !== existingIndex) return item
      const next = { ...item }
      if (effectiveConstraints?.storeId) next.storeId = effectiveConstraints.storeId
      else delete next.storeId
      delete next.volumeL
      delete next.volumeLs
      delete next.selection
      return { ...next, ...sizeConstraints }
    })
    return { items, change: 'updated' }
  }
  return {
    items: [...list, {
      id: newId(),
      query: trimmed,
      ...sizeConstraints,
      ...(effectiveConstraints?.storeId ? { storeId: effectiveConstraints.storeId } : {}),
    }],
    change: 'added',
  }
}

export function removeBasketItem(list: BasketListItem[], id: string): BasketListItem[] {
  return list.filter((i) => i.id !== id)
}

export function loadBasket(): BasketListItem[] {
  if (typeof window === 'undefined') return []
  let parsed: unknown
  try {
    parsed = JSON.parse(window.localStorage.getItem(BASKET_KEY) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  let migrated = false
  const items = parsed.filter((i): i is BasketListItem =>
      typeof i?.id === 'string' && typeof i?.query === 'string' &&
      (i.volumeL == null || (typeof i.volumeL === 'number' && Number.isFinite(i.volumeL) && i.volumeL > 0)) &&
      (i.volumeLs === undefined || (
        i.volumeL == null && Array.isArray(i.volumeLs) && i.volumeLs.length > 0 &&
        i.volumeLs.every((v: unknown) => typeof v === 'number' && Number.isFinite(v) && v > 0)
      )) &&
      (i.storeId === undefined || (typeof i.storeId === 'string' && i.storeId.length > 0)) &&
      (i.quantity === undefined || (Number.isSafeInteger(i.quantity) && i.quantity >= 1)) &&
      (i.selection === undefined || validBasketSelection(i.selection)),
    ).map((item) => {
      const selection = item.selection
      if (!selection) return item
      migrated = true
      const sizes = basketVolumes(item)
      const sizeConstraints = sizes.length > 0
        ? basketSizeConstraints(sizes)
        : selection.identity.volumeL == null ? null : { volumeL: selection.identity.volumeL }
      const next = { ...item, storeId: item.storeId ?? selection.origin.storeId }
      delete next.selection
      delete next.volumeL
      delete next.volumeLs
      return { ...next, ...sizeConstraints }
    })
  if (migrated) window.localStorage.setItem(BASKET_KEY, JSON.stringify(items))
  return items
}

export function saveBasket(list: BasketListItem[]): void {
  window.localStorage.setItem(BASKET_KEY, JSON.stringify(list))
}
