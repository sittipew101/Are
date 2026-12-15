// CI glue. Run with plain Node (type stripping), no install needed.
//   node scripts/ci/ci.ts report       reports/* + dist/ → reports/metrics.json, summary.md, comment-*.md
//   node scripts/ci/ci.ts site <dir>   assemble the GitHub Pages site (gh-pages checkout) in <dir>
//   node scripts/ci/ci.ts paths        fail if the built app (dist/) has an absolute path (must survive a repo rename)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
import {
  appendHistory, assetKey, bundleComment, coverageComment, historyEntry, parseCoverage, parseJunit,
  parseLighthouse, pathProblems, stepSummary, type Bundle, type HistoryEntry, type Metrics, type Pwa,
} from './metrics.ts'

const R = 'reports'
const readJson = <T>(path: string): T | null => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null)

function files(dir: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => statSync(join(dir, f)).isFile())
}

function bundle(dist: string): Bundle | null {
  if (!existsSync(dist)) return null
  const b: Bundle = { gzip: 0, raw: 0, fonts: 0, files: {} }
  for (const f of files(dist)) {
    const buf = readFileSync(join(dist, f))
    if (f.endsWith('.woff2') || f.endsWith('.woff')) { b.fonts += buf.length; continue }
    if (!/\.(js|css|html|webmanifest)$/.test(f)) continue
    const entry = { raw: buf.length, gzip: gzipSync(buf, { level: 9 }).length }
    b.files[assetKey(f.split('\\').join('/'))] = entry
    b.raw += entry.raw
    b.gzip += entry.gzip
  }
  return b
}

function pwa(dist: string): Pwa | null {
  if (!existsSync(dist)) return null
  const manifest = readJson<{ icons?: { sizes?: string }[] }>(join(dist, 'manifest.webmanifest'))
  const sizes = (manifest?.icons ?? []).map((i) => i.sizes)
  return { manifest: !!manifest, icons: sizes.includes('192x192') && sizes.includes('512x512'), serviceWorker: existsSync(join(dist, 'sw.js')) }
}

function report() {
  const junit = join(R, 'junit.xml')
  const cov = readJson<Parameters<typeof parseCoverage>[0]>(join(R, 'coverage/coverage-summary.json'))
  const lh = readJson<Parameters<typeof parseLighthouse>[0]>(join(R, 'lighthouse/manifest.json'))
  const tests = existsSync(junit) ? parseJunit(readFileSync(junit, 'utf8')) : null
  const lighthouse = lh && parseLighthouse(lh)
  const m: Metrics = {
    sha: process.env.HEAD_SHA || process.env.GITHUB_SHA || 'local',
    date: new Date().toISOString(),
    status: process.env.CI_STATUS === 'success' && tests && !tests.failed ? 'success' : 'failure',
    runUrl: process.env.RUN_URL ?? '',
    tests,
    coverage: cov && parseCoverage(cov, process.cwd()),
    bundle: bundle('dist'),
    lighthouse: lighthouse && { ...lighthouse, html: basename(lighthouse.html) },
    pwa: pwa('dist'),
  }
  const base = readJson<Metrics>(join(R, 'base.json'))
  writeFileSync(join(R, 'metrics.json'), JSON.stringify(m, null, 2))
  writeFileSync(join(R, 'summary.md'), stepSummary(m, base) + '\n')
  writeFileSync(join(R, 'comment-coverage.md'), coverageComment(m, base) + '\n')
  writeFileSync(join(R, 'comment-bundle.md'), bundleComment(m, base) + '\n')
}

function copy(from: string, to: string) {
  if (existsSync(from)) cpSync(from, to, { recursive: true, force: true })
}

function site(dir: string) {
  const m = readJson<Metrics>(join(R, 'metrics.json'))
  if (!m) throw new Error('reports/metrics.json missing — run `ci.ts report` first')
  mkdirSync(join(dir, 'data'), { recursive: true })
  const history = appendHistory(readJson<HistoryEntry[]>(join(dir, 'data/history.json')) ?? [], historyEntry(m))
  writeFileSync(join(dir, 'data/history.json'), JSON.stringify(history))
  writeFileSync(join(dir, 'data/latest.json'), JSON.stringify(m, null, 2))
  const pct = m.coverage?.lines
  writeFileSync(join(dir, 'data/coverage-badge.json'), JSON.stringify({
    schemaVersion: 1, label: 'coverage', message: pct === undefined ? 'n/a' : `${pct.toFixed(0)}%`,
    color: pct === undefined ? 'lightgrey' : pct >= 80 ? 'brightgreen' : pct >= 60 ? 'yellow' : 'red',
  }))
  copy('dashboard', dir)
  // replace, don't merge: hashed asset names would otherwise pile up on gh-pages
  rmSync(join(dir, 'reports'), { recursive: true, force: true })
  copy(join(R, 'vitest'), join(dir, 'reports/vitest'))
  copy(join(R, 'coverage'), join(dir, 'reports/coverage'))
  if (m.lighthouse) {
    const html = files(join(R, 'lighthouse')).find((f) => basename(f) === m.lighthouse!.html)
    if (html) { mkdirSync(join(dir, 'reports/lighthouse'), { recursive: true }); cpSync(join(R, 'lighthouse', html), join(dir, 'reports/lighthouse/index.html')) }
  }
  // keep the last green app installed on phones; a red build only updates the dashboard
  if (m.status === 'success' && existsSync('dist')) { rmSync(join(dir, 'app'), { recursive: true, force: true }); copy('dist', join(dir, 'app')) }
  writeFileSync(join(dir, '.nojekyll'), '')
  console.log(`site ready in ${relative(process.cwd(), dir) || '.'}: ${m.sha.slice(0, 7)}, ${history.length} commits in history`)
}

function paths() {
  const problems = pathProblems(readFileSync('dist/index.html', 'utf8'), readFileSync('dist/manifest.webmanifest', 'utf8'))
  for (const p of problems) console.error(`absolute path in the build: ${p}`)
  if (problems.length) process.exit(1)
  console.log('build uses relative paths only')
}

const [cmd, arg] = process.argv.slice(2)
if (cmd === 'report') report()
else if (cmd === 'paths') paths()
else if (cmd === 'site' && arg) site(arg)
else { console.error('usage: ci.ts report | ci.ts site <dir> | ci.ts paths'); process.exit(2) }
