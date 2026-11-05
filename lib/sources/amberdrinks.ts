import * as cheerio from 'cheerio'
import { parseAbv, parseSize } from '../normalize'
import { getStore } from '../stores'
import type { Offer } from '../types'
import { absoluteUrl, fetchText, type SourceAdapter } from './http'

const BASE = 'https://www.amberdrinks.lt'

export function parseAmberdrinks(html: string): Offer[] {
  const $ = cheerio.load(html)
  const store = getStore('amberdrinks')
  const offers: Offer[] = []
  $('li.product-item').each((_, el) => {
    const card = $(el)
    const link = card.find('a.product-item-link').first()
    const title = link.text().trim()
    const priceAttr = card.find('[data-price-type="finalPrice"]').first().attr('data-price-amount')
    const price = priceAttr ? Number(priceAttr) : null
    if (!title || price == null || !Number.isFinite(price) || price <= 0) return
    const oldAttr = card.find('[data-price-type="oldPrice"]').first().attr('data-price-amount')
    const oldPrice = oldAttr ? Number(oldAttr) : null
    // "38%, 0.7 L" — ABV and volume are listed together, separately from the title.
    const attrsText = card.find('.product-additional-attributes').first().text().trim()
    const size = parseSize(attrsText) ?? parseSize(title)
    const img = card.find('img.product-image-photo').first()
    offers.push({
      storeId: 'amberdrinks',
      storeName: store.name,
      sourceId: 'amberdrinks',
      title,
      url: absoluteUrl(link.attr('href'), BASE),
      urlKind: 'product',
      imageUrl: img.attr('data-src') ?? img.attr('src') ?? null,
      price,
      regularPrice: oldPrice != null && oldPrice > price ? oldPrice : null,
      volumeL: size?.volumeL ?? null,
      packCount: size?.packCount ?? 1,
      abv: parseAbv(attrsText) ?? parseAbv(title),
      // No reliable out-of-stock marker was found on the listing page; assume in stock.
      inStock: true,
      channel: 'offline',
      updatedAt: null,
    })
  })
  return offers
}

export const amberdrinks: SourceAdapter = {
  id: 'amberdrinks',
  name: getStore('amberdrinks').name,
  cacheVersion: 2,
  async search(query, signal) {
    return parseAmberdrinks(await fetchText(getStore('amberdrinks').searchUrl!(query), signal))
  },
}
