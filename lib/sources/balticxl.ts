import * as cheerio from 'cheerio'
import type { Cheerio } from 'cheerio'
import type { AnyNode } from 'domhandler'
import { parseAbv, parseSize } from '../normalize'
import { getStore } from '../stores'
import type { Offer } from '../types'
import { absoluteUrl, fetchText, type SourceAdapter } from './http'

const BASE = 'https://www.balticxl.lt'

/** Prices render as `30<sup>49</sup> €`, so euros and cents must be read separately. */
function readSupPrice(el: Cheerio<AnyNode>): number | null {
  if (el.length === 0) return null
  const clone = el.clone()
  clone.find('.price-word').remove()
  const cents = clone.find('sup').first().text().trim()
  clone.find('sup').remove()
  const euros = clone.text().replace(/[^\d]/g, '')
  if (!euros) return null
  const value = Number(`${euros}.${cents || '00'}`)
  return Number.isFinite(value) ? value : null
}

export function parseBalticXl(html: string): Offer[] {
  const $ = cheerio.load(html)
  const store = getStore('balticxl')
  const offers: Offer[] = []
  $('.product-item[data-pid]').each((_, el) => {
    const card = $(el)
    const link = card.find('a.item-title').first()
    const title = (link.attr('title') ?? link.text()).trim()
    const price = readSupPrice(card.find('strong.price').first())
    if (!title || price == null || price <= 0) return
    const oldPrice = readSupPrice(card.find('[class*="old"]').first())
    const size = parseSize(title)
    const onlineOffer: Offer = {
      storeId: 'balticxl',
      storeName: store.name,
      sourceId: 'balticxl',
      title,
      url: absoluteUrl(link.attr('href'), BASE),
      urlKind: 'product',
      imageUrl: card.find('img').first().attr('src') ?? null,
      price,
      regularPrice: oldPrice != null && oldPrice > price ? oldPrice : null,
      volumeL: size?.volumeL ?? null,
      packCount: size?.packCount ?? 1,
      abv: parseAbv(title),
      inStock: card.find('.in-stock-icon').length > 0,
      channel: 'online',
      updatedAt: null,
    }
    offers.push(onlineOffer, { ...onlineOffer, channel: 'offline' })
  })
  return offers
}

export const balticxl: SourceAdapter = {
  id: 'balticxl',
  name: getStore('balticxl').name,
  cacheVersion: 2,
  async search(query, signal) {
    return parseBalticXl(await fetchText(getStore('balticxl').searchUrl!(query), signal))
  },
}
