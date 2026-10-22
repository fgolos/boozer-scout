import { normalizeText } from './normalize'

export type HiddenKeyword = {
  /** Scoped to the search it was added under, like dismissed items: query + normalized keyword. */
  id: string
  query: string
  keyword: string
  addedAt: string
}

export const HIDDEN_KEYWORDS_KEY = 'boozer-scout:hidden-keywords'

export function keywordId(query: string, keyword: string): string {
  return `${normalizeText(query)}::${normalizeText(keyword)}`
}

export function hideKeyword(list: HiddenKeyword[], query: string, keyword: string, now = new Date()): HiddenKeyword[] {
  const normalized = normalizeText(keyword)
  if (!normalized) return list
  const id = keywordId(query, keyword)
  if (list.some((k) => k.id === id)) return list
  return [{ id, query, keyword, addedAt: now.toISOString() }, ...list]
}

export function unhideKeyword(list: HiddenKeyword[], id: string): HiddenKeyword[] {
  return list.filter((k) => k.id !== id)
}

/** True if any active keyword (scoped to this query) is a substring of the offer title. */
export function matchesHiddenKeyword(list: HiddenKeyword[], query: string, title: string): boolean {
  const normalizedTitle = normalizeText(title)
  const normalizedQuery = normalizeText(query)
  return list.some((k) => normalizeText(k.query) === normalizedQuery && normalizedTitle.includes(normalizeText(k.keyword)))
}

export function loadHiddenKeywords(): HiddenKeyword[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(window.localStorage.getItem(HIDDEN_KEYWORDS_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((k): k is HiddenKeyword => typeof k?.query === 'string') : []
  } catch {
    return []
  }
}

export function saveHiddenKeywords(list: HiddenKeyword[]): void {
  window.localStorage.setItem(HIDDEN_KEYWORDS_KEY, JSON.stringify(list))
}
