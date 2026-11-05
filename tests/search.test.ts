import { mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { FileCache } from '@/lib/cache'
import { searchAll, searchSource } from '@/lib/search'
import type { SourceAdapter } from '@/lib/sources'

const adapter = (id: string, impl: SourceAdapter['search']): SourceAdapter => ({ id, name: id, search: impl })

describe('searchSource', () => {
  let cache: FileCache
  beforeEach(() => {
    cache = new FileCache(mkdtempSync(path.join(os.tmpdir(), 'scout-test-')))
  })
  afterEach(() => cache.clear())

  it('caches results and serves them until refresh', async () => {
    const search = vi.fn().mockResolvedValue([])
    const src = adapter('a', search)
    const first = await searchSource(src, 'Campari', { cache, ttlMs: 60_000 })
    const second = await searchSource(src, ' campari ', { cache, ttlMs: 60_000 })
    expect(first.cached).toBe(false)
    expect(second.cached).toBe(true)
    expect(search).toHaveBeenCalledTimes(1)
    await searchSource(src, 'campari', { cache, ttlMs: 60_000, refresh: true })
    expect(search).toHaveBeenCalledTimes(2)
  })

  it('uses a source-specific cache version when offer semantics change', async () => {
    const search = vi.fn().mockResolvedValue([])
    const src = adapter('balticxl', search)
    await searchSource({ ...src, cacheVersion: 1 }, 'Campari', { cache, ttlMs: 60_000 })
    const updated = await searchSource({ ...src, cacheVersion: 2 }, 'Campari', { cache, ttlMs: 60_000 })
    expect(updated.cached).toBe(false)
    expect(search).toHaveBeenCalledTimes(2)
    expect((await searchSource({ ...src, cacheVersion: 2 }, 'Campari', { cache, ttlMs: 60_000 })).cached).toBe(true)
    expect(search).toHaveBeenCalledTimes(2)
  })

  it('reports errors and timeouts without throwing', async () => {
    const failing = await searchSource(adapter('b', () => Promise.reject(new Error('HTTP 403'))), 'x', { cache, ttlMs: 1 })
    expect(failing).toMatchObject({ status: 'error', error: 'HTTP 403' })
    const slow = adapter('c', (_q, signal) => new Promise((_r, reject) => signal.addEventListener('abort', () => reject(signal.reason))))
    expect(await searchSource(slow, 'x', { cache, ttlMs: 1, timeoutMs: 20 })).toMatchObject({ status: 'error', error: 'Timed out' })
  })

  it('carries a warning through for degraded-but-ok results (e.g. a proxy fallback)', async () => {
    const src = adapter('d', () => Promise.resolve({ offers: [], warning: 'used a direct connection instead' }))
    const result = await searchSource(src, 'x', { cache, ttlMs: 60_000 })
    expect(result).toMatchObject({ status: 'ok', warning: 'used a direct connection instead' })
  })

  it('yields results in completion order', async () => {
    const delayed = (id: string, ms: number) => adapter(id, () => new Promise((r) => setTimeout(() => r([]), ms)))
    const order: string[] = []
    for await (const r of searchAll([delayed('slow', 40), delayed('fast', 5)], 'q', { cache, ttlMs: 1 })) order.push(r.sourceId)
    expect(order).toEqual(['fast', 'slow'])
  })
})
