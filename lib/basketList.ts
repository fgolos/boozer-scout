export type BasketListItem = {
  id: string
  query: string
}

export const BASKET_KEY = 'boozer-scout:basket'

const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`)

const sameQuery = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Appends a bottle to the basket, ignoring blank input and case-insensitive duplicates already in it. */
export function addBasketItem(list: BasketListItem[], query: string): BasketListItem[] {
  const trimmed = query.trim()
  if (trimmed.length < 2 || list.some((i) => sameQuery(i.query, trimmed))) return list
  return [...list, { id: newId(), query: trimmed }]
}

export function removeBasketItem(list: BasketListItem[], id: string): BasketListItem[] {
  return list.filter((i) => i.id !== id)
}

export function loadBasket(): BasketListItem[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BASKET_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((i): i is BasketListItem => typeof i?.id === 'string' && typeof i?.query === 'string') : []
  } catch {
    return []
  }
}

export function saveBasket(list: BasketListItem[]): void {
  window.localStorage.setItem(BASKET_KEY, JSON.stringify(list))
}
