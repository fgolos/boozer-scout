import { cacheTtlMs, defaultCacheDir, FileCache } from '@/lib/cache'
import { storeSearchTerm } from '@/lib/match'
import { searchAll } from '@/lib/search'
import { SOURCES } from '@/lib/sources'
import type { SearchStreamEvent } from '@/lib/types'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
// Sources run in parallel; SmartAkcija gets 20 s for paced proxy requests, leaving room for cold starts.
export const maxDuration = 30

const cache = new FileCache(defaultCacheDir())

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const query = (params.get('q') ?? '').trim().slice(0, 100)
  const refresh = params.get('refresh') === '1'
  if (query.length < 2) {
    return Response.json({ error: 'Query must be at least 2 characters' }, { status: 400 })
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: SearchStreamEvent) => controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      send({ type: 'start', query, sources: SOURCES.map((s) => ({ id: s.id, name: s.name })) })
      for await (const result of searchAll(SOURCES, storeSearchTerm(query), { cache, ttlMs: cacheTtlMs(), refresh })) {
        send({ type: 'source', ...result })
      }
      send({ type: 'done' })
      controller.close()
    },
  })

  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' },
  })
}
