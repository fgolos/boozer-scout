export type HistoryBest = {
  storeName: string
  perL: number | null
  price: number
  volumeL: number | null
}

export type HistoryEntry = {
  query: string
  lastSearchedAt: string
  count: number
  pinned: boolean
  best?: HistoryBest
}

export const HISTORY_KEY = 'boozer-scout:history'
export const HISTORY_LIMIT = 30

const sameQuery = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export function recordSearch(list: HistoryEntry[], query: string, now = new Date()): HistoryEntry[] {
  const existing = list.find((e) => sameQuery(e.query, query))
  const entry: HistoryEntry = {
    query: query.trim(),
    lastSearchedAt: now.toISOString(),
    count: (existing?.count ?? 0) + 1,
    pinned: existing?.pinned ?? false,
    best: existing?.best,
  }
  return trim([entry, ...list.filter((e) => e !== existing)])
}

export function recordBest(list: HistoryEntry[], query: string, best: HistoryBest | undefined): HistoryEntry[] {
  return list.map((e) => (sameQuery(e.query, query) ? { ...e, best } : e))
}

export function togglePin(list: HistoryEntry[], query: string): HistoryEntry[] {
  return list.map((e) => (sameQuery(e.query, query) ? { ...e, pinned: !e.pinned } : e))
}

export function removeEntry(list: HistoryEntry[], query: string): HistoryEntry[] {
  return list.filter((e) => !sameQuery(e.query, query))
}

export function suggest(list: HistoryEntry[], input: string, limit = 6): HistoryEntry[] {
  const needle = input.trim().toLowerCase()
  const sorted = sortHistory(list)
  if (!needle) return sorted.slice(0, limit)
  return sorted.filter((e) => e.query.toLowerCase().includes(needle) && !sameQuery(e.query, input)).slice(0, limit)
}

/** Pinned first, then most recent. */
export function sortHistory(list: HistoryEntry[]): HistoryEntry[] {
  return [...list].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.lastSearchedAt.localeCompare(a.lastSearchedAt),
  )
}

function trim(list: HistoryEntry[]): HistoryEntry[] {
  const pinned = list.filter((e) => e.pinned)
  const rest = list.filter((e) => !e.pinned)
  return [...pinned, ...rest.slice(0, Math.max(0, HISTORY_LIMIT - pinned.length))]
}

export function loadHistory(): HistoryEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(HISTORY_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveHistory(list: HistoryEntry[]): void {
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(list))
}
