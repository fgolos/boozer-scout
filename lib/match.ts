import { normalizeText, parseSize, type ParsedSize } from './normalize'

export type ParsedQuery = {
  raw: string
  tokens: string[]
  size: ParsedSize | null
}

export type MatchKind = 'exact' | 'related'

export type MatchResult = {
  score: number
  kind: MatchKind
  reason?: string
}

// Words that usually signal a different product than the plain spirit the user asked for.
const VARIANT_STEMS = [
  'spritz', 'mini', 'nealkohol', 'non alcoholic', 'alcohol free', 'zero', '0%', 'kokteil', 'cocktail',
  'skardin', 'sirup', 'syrup', 'saldain', 'sokolad', 'ledai', 'rtd', 'mix', 'soda', 'flavour', 'flavor',
  'mojito',
]

const SIZE_PATTERN = /(\d+\s*[x×*]\s*)?\d+(?:[.,]\d+)?\s*(ml|cl|dl|ltr|litr|l)(?![a-ząčęėįšųūž])(\s*[x×*]\s*\d+)?/gi

const SIZE_TOLERANCE_L = 0.051

export function tokenize(text: string): string[] {
  return normalizeText(text).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)
}

export function parseQuery(raw: string): ParsedQuery {
  const size = parseSize(raw)
  return { raw: raw.trim(), tokens: tokenize(raw.replace(SIZE_PATTERN, ' ')), size }
}

/** Text sent to store search engines: sizes are dropped because many shops AND every word. */
export function storeSearchTerm(raw: string): string {
  const stripped = raw.replace(SIZE_PATTERN, ' ').replace(/\s+/g, ' ').trim()
  return stripped.length >= 2 ? stripped : raw.trim()
}

export function matchOffer(
  query: ParsedQuery,
  title: string,
  volumeL: number | null,
  packCount = 1,
): MatchResult | null {
  if (query.tokens.length === 0) return null
  const titleTokens = tokenize(title)
  const titleJoined = titleTokens.join('')
  const matched = query.tokens.filter(
    (q) =>
      titleTokens.some((t) => t === q || (q.length >= 3 && t.startsWith(q))) ||
      (q.length >= 4 && titleJoined.includes(q)),
  ).length
  const score = matched / query.tokens.length
  if (score < 0.5) return null
  if (score < 1) return { score, kind: 'related', reason: 'partial name match' }

  const queryNorm = query.tokens.join(' ')
  const titleNorm = normalizeText(title)
  const variant = VARIANT_STEMS.find(
    (stem) => !queryNorm.includes(stem) && new RegExp(`(^|[^a-z0-9])${escape(stem)}`).test(titleNorm),
  )
  if (variant) return { score, kind: 'related', reason: `variant (${variant})` }

  if (query.size && volumeL != null) {
    const sizeDiffers =
      Math.abs(query.size.volumeL - volumeL) > SIZE_TOLERANCE_L ||
      (query.size.packCount > 1 && query.size.packCount !== packCount)
    if (sizeDiffers) return { score, kind: 'related', reason: 'different size' }
  }
  return { score, kind: 'exact' }
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
