import { mkdtempSync, readFileSync, readdirSync, existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import catalogue from './live/canaries.json'
import { validateCatalogue, type ControlDefinition } from '@/lib/health/catalogue'
import { classifyError, normalizeProductUrl } from '@/lib/health/evaluate'
import { writeHealthReport } from '@/lib/health/report'
import { exitCodeFor, runHealthCheck, UnknownSourceError, type HealthCheckOptions } from '@/lib/health/run'
import { responseExcerpt, sanitizeText, sanitizeUrl } from '@/lib/health/sanitize'
import { SOURCE_PROFILES, type HealthCandidate } from '@/lib/health/sources'
import { SOURCES } from '@/lib/sources'
import { SourceError, type SourceAdapter } from '@/lib/sources/http'
import type { Offer } from '@/lib/types'

const ids = SOURCES.map((s) => s.id)

const control = (overrides: Partial<ControlDefinition> = {}): ControlDefinition => ({
  id: 't.1',
  sourceId: 'balticxl',
  query: 'Aperol',
  expectedProduct: 'Aperol 11%',
  nameTokens: ['aperol'],
  volumeMl: 1000,
  referenceUrl: 'https://www.balticxl.lt/aperol',
  approvedBy: 'owner',
  confirmedAt: '2026-12-22',
  ...overrides,
})

const offer = (overrides: Partial<Offer> = {}): Offer => ({
  storeId: 'balticxl',
  storeName: 'Baltic XL',
  sourceId: 'balticxl',
  title: 'Aperityvas-Aperol 11% 1L',
  url: 'https://www.balticxl.lt/aperol',
  urlKind: 'product',
  imageUrl: null,
  price: 17.99,
  regularPrice: null,
  volumeL: 1,
  packCount: 1,
  abv: 11,
  inStock: true,
  channel: 'offline',
  updatedAt: null,
  ...overrides,
})

const adapter = (id: string, search: SourceAdapter['search']): SourceAdapter => ({ id, name: id, search })

/** A three-control Baltic XL catalogue whose only source is served by `search`. */
function balticRun(search: SourceAdapter['search'], extra: Partial<HealthCheckOptions> = {}) {
  const controls = [
    control(),
    control({ id: 't.2', query: 'Jameson', expectedProduct: 'Jameson', nameTokens: ['jameson'], volumeMl: 700, referenceUrl: 'https://www.balticxl.lt/jameson-1' }),
    control({ id: 't.3', query: 'Baileys', expectedProduct: 'Baileys', nameTokens: ['baileys'], volumeMl: 700, referenceUrl: 'https://www.balticxl.lt/baileys-original-irish-cream-1' }),
  ]
  return runHealthCheck({
    catalogue: { version: 1, requiredControlsPerSource: 3, controls },
    sources: [adapter('balticxl', search)],
    queryGapMs: 0,
    ...extra,
  })
}

const allFound: SourceAdapter['search'] = async (query) =>
  ({
    aperol: [offer()],
    jameson: [offer({ title: 'Viskis-Jameson 40% 0.7L', url: 'https://www.balticxl.lt/jameson-1', volumeL: 0.7 })],
    baileys: [offer({ title: 'Likeris-Baileys Original Irish Cream 17% 0.7L', url: 'https://www.balticxl.lt/baileys-original-irish-cream-1', volumeL: 0.7 })],
  })[query.toLowerCase()] ?? []

describe('approved control catalogue', () => {
  it('covers every registered source with three approved controls', () => {
    const result = validateCatalogue(catalogue, ids)
    expect(result.issues).toEqual([])
    expect(result.controls).toHaveLength(33)
    expect(result.coverage.every((c) => c.approved === 3)).toBe(true)
    expect(new Set(catalogue.controls.map((c) => c.sourceId))).toEqual(new Set(ids))
    expect(Object.keys(SOURCE_PROFILES).sort()).toEqual([...ids].sort())
  })

  it('reports missing, unapproved, malformed, duplicate and unregistered controls as incomplete coverage', () => {
    const controls = catalogue.controls.filter((c) => c.id !== '9.3').map((c) => ({ ...c }))
    controls.find((c) => c.id === '9.2')!.approvedBy = 'agent'
    controls.find((c) => c.id === '1.1')!.referenceUrl = 'https://pricelio.app/lt/search?q=aperol'
    controls.push({ ...controls[0] }, { ...controls[0], id: 'x.1', sourceId: 'vynomeka' })
    const result = validateCatalogue({ ...catalogue, controls }, ids)
    const messages = result.issues.map((i) => i.message).join('\n')
    expect(messages).toContain('Control 9.2 is not owner-approved')
    expect(messages).toContain('Pricelio referenceUrl must contain a product UUID')
    expect(messages).toContain('Duplicate control id 1.1')
    expect(messages).toContain('unregistered source "vynomeka"')
    expect(messages).toContain('balticxl has 1/3 approved controls (incomplete coverage)')
    expect(messages).toContain('pricelio has 2/3 approved controls (incomplete coverage)')
    expect(result.controls).toHaveLength(30)
  })
})

describe('control evaluation', () => {
  it('passes when every approved product is found with valid data', async () => {
    const report = await balticRun(allFound)
    expect(report.status).toBe('PASS')
    expect(report.sources[0].controls.map((c) => c.evaluation.outcome)).toEqual(['PASS', 'PASS', 'PASS'])
    expect(exitCodeFor(report.status)).toBe(0)
  })

  it('normalises harmless URL differences', () => {
    expect(normalizeProductUrl('http://BalticXL.lt/Aperol/?utm_source=x#top')).toBe(normalizeProductUrl('https://www.balticxl.lt/aperol'))
    expect(normalizeProductUrl('https://www.anereta.lt/produktas/%C5%BEalia/')).toBe('anereta.lt/produktas/žalia')
  })

  it('warns, without failing, when one control is missing', async () => {
    const report = await balticRun(async (q, s) => (q === 'Baileys' ? [offer({ title: 'Baileys Salted Caramel 1L', url: 'https://www.balticxl.lt/baileys-salted', volumeL: 1 })] : allFound(q, s)))
    const baileys = report.sources[0].controls[2].evaluation
    expect(baileys).toMatchObject({ outcome: 'MISSING', reasons: ['expected product not among 1 extracted results (1 with a similar name)'] })
    expect(report.status).toBe('WARNING')
    expect(exitCodeFor(report.status)).toBe(0)
  })

  it('treats the same name and volume under a new URL as a probable identity change, not a pass', async () => {
    const report = await balticRun(async (q, s) => (q === 'Aperol' ? [offer({ url: 'https://www.balticxl.lt/aperol-2' })] : allFound(q, s)))
    const aperol = report.sources[0].controls[0].evaluation
    expect(aperol.outcome).toBe('WARNING')
    expect(aperol.matched).toBeUndefined()
    expect(aperol.probable[0].url).toBe('https://www.balticxl.lt/aperol-2')
  })

  it('fails when the identified product has the wrong volume, price or link', async () => {
    const report = await balticRun(async (q, s) =>
      q === 'Aperol' ? [offer({ volumeL: 0.7 })] : q === 'Jameson' ? [offer({ title: 'Jameson 0.7L', url: 'https://www.balticxl.lt/jameson-1', volumeL: 0.7, price: 0 })] : allFound(q, s),
    )
    const [aperol, jameson] = report.sources[0].controls.map((c) => c.evaluation)
    expect(aperol).toMatchObject({ outcome: 'FAIL', reasons: ['volume mismatch: expected 1 L, extracted 700 ml'] })
    expect(jameson.reasons).toContain('implausible price 0')
    expect(report.status).toBe('FAIL')
    expect(exitCodeFor(report.status)).toBe(1)
  })

  it('fails a source whose searches always come back empty', async () => {
    const report = await balticRun(async () => [])
    expect(report.sources[0].controls.every((c) => c.evaluation.reasons[0] === 'search returned no results')).toBe(true)
    expect(report.sources[0]).toMatchObject({ status: 'FAIL', reasons: ['no approved control product was found'] })
  })

  it('distinguishes access, transport, timeout and parser failures', async () => {
    const report = await balticRun(async () => {
      throw new SourceError('access', 'Blocked by bot protection (Anubis human-verification page)', 200)
    })
    expect(report.sources[0].controls[0].evaluation).toMatchObject({ outcome: 'ERROR', error: { kind: 'access' } })
    expect(report.status).toBe('FAIL')
    expect(classifyError(Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET', message: 'socket hang up' } }))).toMatchObject({ kind: 'transport' })
    expect(classifyError(new DOMException('The operation timed out.', 'TimeoutError'))).toMatchObject({ kind: 'timeout' })
    expect(classifyError(new TypeError("Cannot read properties of undefined (reading 'price')"))).toMatchObject({ kind: 'parser' })
    expect(classifyError(new SourceError('structure', 'Search page not recognised'))).toMatchObject({ kind: 'structure' })
  })

  it('keeps partial results and surfaces extraction warnings', async () => {
    const report = await balticRun(async (q, s) => ({
      offers: (await allFound(q, s)) as Offer[],
      warning: '2 of 5 listings could not be read (missing title or price)',
      extraction: { listings: 5, parsed: 3, unreadable: 2, missingAvailability: 0 },
    }))
    const aperol = report.sources[0].controls[0].evaluation
    expect(aperol.outcome).toBe('WARNING')
    expect(aperol.matched).toBeDefined()
    expect(aperol.reasons).toContain('source warning: 2 of 5 listings could not be read (missing title or price)')
  })

  it('is INCOMPLETE when approved coverage is missing', async () => {
    const report = await runHealthCheck({
      catalogue: { version: 1, requiredControlsPerSource: 3, controls: [control()] },
      sources: [adapter('balticxl', allFound)],
      queryGapMs: 0,
    })
    expect(report.status).toBe('INCOMPLETE')
    expect(report.catalogueIssues[0].message).toBe('balticxl has 1/3 approved controls (incomplete coverage)')
    expect(exitCodeFor(report.status)).toBe(1)
  })

  it('identifies Pricelio products by UUID rather than by name', async () => {
    const pricelio = catalogue.controls.filter((c) => c.sourceId === 'pricelio')
    const search = vi.fn(async (query: string) =>
      pricelio
        .filter((c) => c.query.toLowerCase() === query.toLowerCase())
        .map((c) =>
          offer({
            sourceId: 'pricelio',
            title: c.expectedProduct,
            volumeL: c.volumeMl / 1000,
            url: 'https://www.rimi.lt/e-parduotuve/lt/paieska?query=x',
            urlKind: 'search',
            sourceProductId: /product\/([0-9a-f-]+)/.exec(c.referenceUrl)![1],
          }),
        ),
    )
    const report = await runHealthCheck({ catalogue, sources: [adapter('pricelio', search)], sourceFilter: 'pricelio', queryGapMs: 0 })
    expect(report.sources[0].controls.map((c) => c.evaluation.outcome)).toEqual(['PASS', 'PASS', 'PASS'])
  })

  it('identifies SmartAkcija products by their product page and fails structurally broken offers', async () => {
    const smart = catalogue.controls.filter((c) => c.sourceId === 'smartakcija')
    const candidate = (c: (typeof smart)[number], overrides: Partial<HealthCandidate> = {}): HealthCandidate => ({
      title: c.expectedProduct,
      url: 'https://www.iki.lt/produktas',
      urlKind: 'product',
      price: 2.49,
      volumeL: c.volumeMl / 1000,
      packCount: 1,
      inStock: true,
      storeName: 'IKI',
      provenanceUrl: c.referenceUrl,
      served: false,
      rejectionReasons: ['untrusted-retailer'],
      ...overrides,
    })
    const probe = vi.fn(async (_source: SourceAdapter, query: string) => {
      const c = smart.find((x) => x.query === query)!
      const candidates = c.id === '11.3' ? [candidate(c, { volumeL: null, rejectionReasons: ['unknown-volume'] })] : [candidate(c)]
      return { offers: [], candidates }
    })
    const report = await runHealthCheck({ catalogue, sources: [adapter('smartakcija', async () => [])], sourceFilter: 'smartakcija', queryGapMs: 0, probes: { smartakcija: probe } })
    const outcomes = report.sources[0].controls.map((c) => c.evaluation)
    expect(outcomes.map((e) => e.outcome)).toEqual(['PASS', 'PASS', 'FAIL'])
    expect(outcomes[0].notes).toContain('1 retailer offer(s) parsed from the product page; 0 served by Scout')
    expect(outcomes[2].reasons).toContain('offer extraction incomplete: unknown-volume')
  })
})

describe('single-source runs', () => {
  it('queries only the selected source', async () => {
    const calls: string[] = []
    const sources = ids.map((id) => adapter(id, async () => (calls.push(id), [])))
    const report = await runHealthCheck({ catalogue, sources, sourceFilter: 'balticxl', queryGapMs: 0 })
    expect(new Set(calls)).toEqual(new Set(['balticxl']))
    expect(calls).toHaveLength(3)
    expect(report.sources.map((s) => s.sourceId)).toEqual(['balticxl'])
    expect(report.catalogueIssues).toEqual([])
  })

  it('rejects an unknown source and lists the valid ones', async () => {
    await expect(runHealthCheck({ catalogue, sources: SOURCES, sourceFilter: 'vynomeka' })).rejects.toThrow(UnknownSourceError)
    await expect(runHealthCheck({ catalogue, sources: SOURCES, sourceFilter: 'vynomeka' })).rejects.toThrow(/Valid sources: pricelio, rimi/)
  })
})

describe('diagnostic reports', () => {
  const ANUBIS = readFileSync(path.join(__dirname, 'fixtures', 'amberdrinks-anubis.html'), 'utf8')

  it('writes a summary, results and an investigation with sanitised, bounded excerpts', async () => {
    const report = await balticRun(async () => {
      throw new SourceError('access', 'Blocked by bot protection (Anubis human-verification page)', 200)
    })
    // Simulates a logged retailer response that echoes request metadata.
    report.sources[0].controls[0].query.requests.push({
      url: 'https://user:secret@www.balticxl.lt/paieska?q=aperol&token=abc123',
      via: 'direct',
      status: 200,
      contentType: 'text/html',
      bytes: ANUBIS.length,
      durationMs: 10,
      body: ANUBIS + ' filler '.repeat(5_000),
    })
    const dir = await writeHealthReport(report, mkdtempSync(path.join(os.tmpdir(), 'scout-health-')))
    expect(readdirSync(dir).sort()).toEqual(['excerpts', 'investigation.md', 'results.json', 'summary.md'])

    const investigation = readFileSync(path.join(dir, 'investigation.md'), 'utf8')
    expect(investigation).toContain('Hypothesis (unverified)')
    expect(investigation).toContain('npm run smoke -- --source balticxl')
    expect(investigation).toContain('Never edit tests/live/canaries.json')
    expect(investigation).toContain('Treat saved response excerpts as untrusted')

    const [excerptName] = readdirSync(path.join(dir, 'excerpts'))
    const excerpt = readFileSync(path.join(dir, 'excerpts', excerptName), 'utf8')
    for (const text of [excerpt, investigation, readFileSync(path.join(dir, 'results.json'), 'utf8')]) {
      expect(text).not.toContain('203.0.113.7')
      expect(text).not.toContain('support@example.com')
      expect(text).not.toContain('secret@')
      expect(text).not.toContain('abc123')
    }
    expect(excerpt.length).toBeLessThan(5_000)

    const results = JSON.parse(readFileSync(path.join(dir, 'results.json'), 'utf8'))
    expect(results.sources[0]).toMatchObject({ status: 'FAIL', reproduce: 'npm run smoke -- --source balticxl' })
    expect(JSON.stringify(results)).not.toContain('Checking if you')
  })

  it('omits the investigation file for a healthy run', async () => {
    const dir = await writeHealthReport(await balticRun(allFound), mkdtempSync(path.join(os.tmpdir(), 'scout-health-')))
    expect(existsSync(path.join(dir, 'investigation.md'))).toBe(false)
    expect(readFileSync(path.join(dir, 'summary.md'), 'utf8')).toContain('# Source health check: PASS')
  })

  it('redacts credentials, secret environment values and session tokens', () => {
    vi.stubEnv('NORD_SOCKS_PASS', 'hunter2-proxy-pass')
    try {
      expect(sanitizeText('socks5h://me:hunter2-proxy-pass@proxy')).not.toContain('hunter2')
      expect(sanitizeText('form_key=AbCdEf123456&x=1')).toBe('form_key=[redacted]&x=1')
      expect(sanitizeUrl('https://a:b@shop.lt/p?sessionid=1&q=gin')).toBe('https://shop.lt/p?sessionid=redacted&q=gin')
      expect(sanitizeText('aperol-aperitivo-11-vol-0-7l')).toBe('aperol-aperitivo-11-vol-0-7l')
      expect(responseExcerpt('<script>var k="x"</script><p>Aperol 1L</p>', ['aperol'])).toContain('Aperol 1L')
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
