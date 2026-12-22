import * as cheerio from 'cheerio'
import type { Cheerio } from 'cheerio'
import type { AnyNode } from 'domhandler'
import { normalizeText, parseAbv, parsePrice, parseSize } from '../normalize'
import { getStore } from '../stores'
import type { Offer } from '../types'
import { absoluteUrl, extractionPayload, fetchText, type SearchPayload, type SourceAdapter } from './http'

const BASE = 'https://www.vynomeka.lt'
/** Search pages hold 32 listings; page size and sort (most expensive first) are session-only settings. */
export const VYNOMEKA_PAGE_SIZE = 32
export const VYNOMEKA_MAX_PAGES = 4

/**
 * Prices are rendered as `19<sup>95</sup>&nbsp;<span>€</span>`, so naive text parsing would read 1995.
 * Returns null unless the whole-euro part and (optional) two-digit cents are both well formed.
 */
export function parseVynomekaPrice(el: Cheerio<AnyNode>): number | null {
  if (el.length === 0) return null
  const sup = el.find('sup').first()
  if (sup.length === 0) return parsePrice(el.text())
  const cents = sup.text().trim()
  const clone = el.clone()
  clone.find('sup, span').remove()
  const euros = clone.text().replace(/[\s\u00a0]|€/g, '')
  if (!/^\d+$/.test(euros) || !/^\d{2}$/.test(cents)) return null
  return Number(euros) + Number(cents) / 100
}

export function parseVynomeka(html: string): Offer[] {
  return extractVynomeka(html).offers
}

export function extractVynomeka(html: string) {
  const $ = cheerio.load(html)
  const store = getStore('vynomeka')
  const offers: Offer[] = []
  const cards = $('.product-list .product-item[data-pid]')
  let unreadable = 0
  let missingAvailability = 0
  cards.each((_, el) => {
    const card = $(el)
    const link = card.find('a.item-title').first()
    const title = (link.find('span[content]').attr('content') ?? link.text()).trim()
    const url = absoluteUrl(link.attr('href'), BASE)
    const price = parseVynomekaPrice(card.find('strong.price').first())
    if (!title || !url || price == null || price <= 0) {
      unreadable++
      return
    }
    const oldPrice = parseVynomekaPrice(card.find('s.old-price').first())
    const inStock = card.find('.in-stock-icon').length > 0
    if (!inStock) missingAvailability++
    const size = parseSize(title)
    offers.push({
      storeId: 'vynomeka',
      storeName: store.name,
      sourceId: 'vynomeka',
      title,
      url,
      urlKind: 'product',
      imageUrl: absoluteUrl(card.find('.item-image-wrapper img').first().attr('src'), BASE),
      price,
      regularPrice: oldPrice != null && oldPrice > price ? oldPrice : null,
      volumeL: size?.volumeL ?? null,
      packCount: size?.packCount ?? 1,
      abv: parseAbv(title),
      inStock,
      channel: 'online',
      updatedAt: null,
      sourceProductId: card.attr('data-pid'),
    })
  })
  const heading = normalizeText($('#middle_blocks h2').first().text())
  const totalMatch = /rasta prekiu:? (\d+)/.exec(heading)
  const total = totalMatch ? Number(totalMatch[1]) : null
  // "Pagal Jūsų paieškos frazę prekių nerasta." with "Rasta prekių: 0" when nothing matches.
  const emptyMarker = total === 0 || normalizeText($('.message.warning').text()).includes('prekiu nerasta')
  return { offers, listings: cards.length, unreadable, missingAvailability, emptyMarker, total }
}

function pageUrl(query: string, offset: number): string {
  const url = getStore('vynomeka').searchUrl!(query)
  return offset > 0 ? `${url}&offset=${offset}` : url
}

/** Fetches page 1, then the remaining pages (up to the cap) in parallel; later-page failures keep page 1 results. */
export async function searchVynomeka(
  query: string,
  signal: AbortSignal,
  fetchPage: (url: string, signal: AbortSignal) => Promise<string> = fetchText,
): Promise<SearchPayload> {
  const first = extractVynomeka(await fetchPage(pageUrl(query, 0), signal))
  const total = first.total ?? first.listings
  const pages = Math.min(Math.ceil(total / VYNOMEKA_PAGE_SIZE), VYNOMEKA_MAX_PAGES)
  const offsets = Array.from({ length: Math.max(pages - 1, 0) }, (_, i) => (i + 1) * VYNOMEKA_PAGE_SIZE)
  const results = await Promise.allSettled(offsets.map(async (offset) => extractVynomeka(await fetchPage(pageUrl(query, offset), signal))))

  const seen = new Set<string>()
  const offers: Offer[] = []
  const add = (pageOffers: Offer[]) => {
    for (const offer of pageOffers) {
      const key = offer.sourceProductId ?? offer.url!
      if (seen.has(key)) continue
      seen.add(key)
      offers.push(offer)
    }
  }
  let { listings, unreadable, missingAvailability } = first
  const warnings: string[] = []
  add(first.offers)
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      const reason = result.reason instanceof Error ? result.reason.message : String(result.reason)
      warnings.push(`results page ${i + 2} could not be loaded (${reason})`)
      return
    }
    listings += result.value.listings
    unreadable += result.value.unreadable
    missingAvailability += result.value.missingAvailability
    add(result.value.offers)
  })
  if (total > VYNOMEKA_MAX_PAGES * VYNOMEKA_PAGE_SIZE) {
    warnings.push(`only the ${VYNOMEKA_MAX_PAGES * VYNOMEKA_PAGE_SIZE} most expensive of ${total} results were read; refine the search`)
  }
  return extractionPayload(
    { offers, listings, unreadable, missingAvailability, emptyMarker: first.emptyMarker },
    warnings.length ? warnings.join('; ') : undefined,
  )
}

export const vynomeka: SourceAdapter = {
  id: 'vynomeka',
  name: getStore('vynomeka').name,
  search: (query, signal) => searchVynomeka(query, signal),
}
