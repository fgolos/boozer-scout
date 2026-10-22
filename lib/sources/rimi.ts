import * as cheerio from 'cheerio'
import { parseAbv, parsePrice, parseSize } from '../normalize'
import { getStore } from '../stores'
import type { Offer } from '../types'
import { absoluteUrl, fetchText, type SourceAdapter } from './http'

const BASE = 'https://www.rimi.lt'

export function parseRimi(html: string): Offer[] {
  const $ = cheerio.load(html)
  const store = getStore('rimi')
  const offers: Offer[] = []
  $('.js-product-container[data-gtm-eec-product]').each((_, el) => {
    const card = $(el)
    let data: { name?: string; price?: number }
    try {
      data = JSON.parse(card.attr('data-gtm-eec-product') ?? '{}')
    } catch {
      return
    }
    const title = data.name ?? card.find('.card__name').text().trim()
    const price = typeof data.price === 'number' ? data.price : null
    if (!title || price == null || price <= 0) return
    const oldPrice = parsePrice(card.find('.old-price-tag, [class*="old-price"]').first().text())
    const img = card.find('.card__image-wrapper img').first()
    const size = parseSize(title)
    offers.push({
      storeId: 'rimi',
      storeName: store.name,
      sourceId: 'rimi',
      title,
      url: absoluteUrl(card.find('a.card__url').attr('href'), BASE),
      urlKind: 'product',
      imageUrl: img.attr('data-src') ?? img.attr('src') ?? null,
      price,
      regularPrice: oldPrice != null && oldPrice > price ? oldPrice : null,
      volumeL: size?.volumeL ?? null,
      packCount: size?.packCount ?? 1,
      abv: parseAbv(title),
      inStock: !card.hasClass('-disabled'),
      channel: 'online',
      updatedAt: null,
    })
  })
  return offers
}

export const rimi: SourceAdapter = {
  id: 'rimi',
  name: getStore('rimi').name,
  async search(query, signal) {
    return parseRimi(await fetchText(getStore('rimi').searchUrl!(query), signal))
  },
}
