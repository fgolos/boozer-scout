import { normalizeText } from './normalize'

export type DismissedEntry = {
  /** Stable identity for a product at a store, scoped to the search it was dismissed from: query + storeId + normalized title. */
  id: string
  query: string
  storeId: string
  storeName: string
  title: string
  dismissedAt: string
}

export const DISMISSED_KEY = 'boozer-scout:dismissed'

export function dismissedId(query: string, storeId: string, title: string): string {
  return `${normalizeText(query)}::${storeId}::${normalizeText(title)}`
}

export function dismiss(
  list: DismissedEntry[],
  query: string,
  storeId: string,
  storeName: string,
  title: string,
  now = new Date(),
): DismissedEntry[] {
  const id = dismissedId(query, storeId, title)
  if (list.some((e) => e.id === id)) return list
  return [{ id, query, storeId, storeName, title, dismissedAt: now.toISOString() }, ...list]
}

export function restore(list: DismissedEntry[], id: string): DismissedEntry[] {
  return list.filter((e) => e.id !== id)
}

export function loadDismissed(): DismissedEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(DISMISSED_KEY) ?? '[]')
    // Drop entries from an older schema (e.g. missing `query`, added when dismissal became per-search) rather than crash.
    return Array.isArray(parsed) ? parsed.filter((e): e is DismissedEntry => typeof e?.query === 'string') : []
  } catch {
    return []
  }
}

export function saveDismissed(list: DismissedEntry[]): void {
  window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(list))
}
