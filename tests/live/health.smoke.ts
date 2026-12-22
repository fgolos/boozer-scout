import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import catalogue from './canaries.json'
import { exitCodeFor, runHealthCheck } from '@/lib/health/run'
import { formatConsoleSummary, writeHealthReport } from '@/lib/health/report'
import { SOURCES } from '@/lib/sources'

// Manual live source health check: `npm run smoke` or `npm run smoke -- --source balticxl`.
// Runs the owner-approved controls through the production adapters with fresh requests and writes
// a local report to reports/source-health/ (gitignored). Skipped for ad-hoc SMOKE_QUERY runs.
const REPORT_ROOT = path.resolve(__dirname, '../../reports/source-health')

describe.skipIf(Boolean(process.env.SMOKE_QUERY))('live source health', () => {
  it('finds the approved control products', { timeout: 15 * 60_000 }, async () => {
    const report = await runHealthCheck({
      catalogue,
      sources: SOURCES,
      sourceFilter: process.env.SMOKE_SOURCE || undefined,
      onProgress: (message) => console.log(`  ${message}`),
    })
    const dir = await writeHealthReport(report, REPORT_ROOT)
    const summary = formatConsoleSummary(report, path.relative(process.cwd(), dir))
    // scripts/smoke.mjs prints this after Vitest exits, because Vitest may hide console output of passing tests.
    if (process.env.SMOKE_SUMMARY_FILE) await writeFile(process.env.SMOKE_SUMMARY_FILE, summary + '\n', 'utf8')
    else console.log(`\n${summary}\n`)
    expect(exitCodeFor(report.status), `Source health ${report.status}; see ${dir}`).toBe(0)
  })
})
