// Pure helpers for CI: parse reports into one Metrics object and render markdown from it.
// Kept free of fs/process so they are unit-tested (metrics.test.ts); ci.ts does the I/O.
import { relative } from 'node:path'

export type TestFile = { name: string; total: number; failed: number; skipped: number; seconds: number }
export type Tests = {
  total: number; passed: number; failed: number; skipped: number; seconds: number
  files: TestFile[]; failures: { file: string; name: string; message: string }[]
}
export type Coverage = { lines: number; statements: number; functions: number; branches: number; files: Record<string, number> }
export type Bundle = { gzip: number; raw: number; fonts: number; files: Record<string, { raw: number; gzip: number }> }
export type Lighthouse = { performance: number; accessibility: number; bestPractices: number; seo: number; html: string }
export type Pwa = { manifest: boolean; icons: boolean; serviceWorker: boolean }
export type Metrics = {
  sha: string; date: string; status: 'success' | 'failure'; runUrl: string
  tests: Tests | null; coverage: Coverage | null; bundle: Bundle | null; lighthouse: Lighthouse | null; pwa: Pwa | null
}
export type HistoryEntry = {
  sha: string; date: string; tests: number; passed: number; coverage: number | null; gzip: number | null
  lighthouse: Omit<Lighthouse, 'html'> | null
}

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? ''
const unescape = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')

export function parseJunit(xml: string): Tests {
  const files: TestFile[] = [...xml.matchAll(/<testsuite\s[^>]*>/g)].map(([tag]) => ({
    name: unescape(attr(tag, 'name')),
    total: Number(attr(tag, 'tests')),
    failed: Number(attr(tag, 'failures')) + Number(attr(tag, 'errors')),
    skipped: Number(attr(tag, 'skipped')),
    seconds: Number(attr(tag, 'time')),
  }))
  const failures = [...xml.matchAll(/<testcase\s([^>]*)>\s*<(?:failure|error)\s([^>]*)>/g)].map(([, tc, f]) => ({
    file: unescape(attr(' ' + tc, 'classname')),
    name: unescape(attr(' ' + tc, 'name')),
    message: unescape(attr(' ' + f, 'message')).split('\n')[0].slice(0, 200),
  }))
  const sum = (k: 'total' | 'failed' | 'skipped' | 'seconds') => files.reduce((n, f) => n + f[k], 0)
  const total = sum('total'), failed = sum('failed'), skipped = sum('skipped')
  return { total, passed: total - failed - skipped, failed, skipped, seconds: sum('seconds'), files, failures }
}

type Pct = { pct: number }
export function parseCoverage(summary: Record<string, Record<string, Pct>>, root: string): Coverage {
  const { total, ...rest } = summary
  const files: Record<string, number> = {}
  for (const [path, s] of Object.entries(rest)) files[relative(root, path)] = s.lines.pct
  return { lines: total.lines.pct, statements: total.statements.pct, functions: total.functions.pct, branches: total.branches.pct, files }
}

/** assets/index-BxYz12_A.js → assets/index.js (Vite's 8-char content hash). */
export const assetKey = (path: string) => path.replace(/-[\w-]{8}(?=\.\w+$)/, '')

type LhRun = { isRepresentativeRun: boolean; htmlPath: string; summary: Record<string, number> }
export function parseLighthouse(runs: LhRun[]): Lighthouse | null {
  const run = runs.find((r) => r.isRepresentativeRun) ?? runs[0]
  if (!run) return null
  const s = (k: string) => Math.round((run.summary[k] ?? 0) * 100)
  return { performance: s('performance'), accessibility: s('accessibility'), bestPractices: s('best-practices'), seo: s('seo'), html: run.htmlPath }
}

// ---------- markdown ----------

export const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`
const signed = (n: number, digits = 1) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n).toFixed(digits)
const signedKb = (bytes: number) => `${signed(bytes / 1024)} KB`
const dot = (ok: boolean) => (ok ? '🟢' : '🔴')
const bar = (pct: number, size = 10) => '█'.repeat(Math.round((pct / 100) * size)).padEnd(size, '░')
const shortSha = (m: Metrics) => m.sha.slice(0, 7)

export function coverageComment(head: Metrics, base: Metrics | null): string {
  const out = ['<!-- n5-quest:coverage -->']
  const c = head.coverage
  if (!c) return [...out, '### Coverage', '', 'No coverage report — tests did not finish.'].join('\n')
  const b = base?.coverage
  const delta = b ? ` (${signed(c.lines - b.lines)} vs \`main\` ${shortSha(base!)})` : ''
  out.push(`### Coverage ${c.lines.toFixed(1)}% lines${delta}`, '')
  out.push('| Metric | This PR | main | Δ |', '| --- | ---: | ---: | ---: |')
  for (const k of ['lines', 'statements', 'functions', 'branches'] as const)
    out.push(`| ${k} | ${c[k].toFixed(1)}% | ${b ? b[k].toFixed(1) + '%' : '—'} | ${b ? signed(c[k] - b[k]) : '—'} |`)
  if (!b) return [...out, '', 'No baseline from `main` yet — the diff appears once `main` has been built once.'].join('\n')

  const names = [...new Set([...Object.keys(c.files), ...Object.keys(b.files)])].sort()
  const changed = names.filter((n) => c.files[n] !== b.files[n])
  out.push('', changed.length ? `#### Files with changed coverage (${changed.length})` : 'No file changed coverage.')
  if (changed.length) {
    out.push('', '| File | Lines | Δ |', '| --- | --- | ---: |')
    for (const n of changed) {
      const now = c.files[n], was = b.files[n]
      const cell = now === undefined ? 'removed' : `\`${bar(now)}\` ${now.toFixed(0)}%`
      out.push(`| \`${n}\` | ${cell} | ${now === undefined ? '—' : was === undefined ? 'new' : signed(now - was)} |`)
    }
  }
  return out.join('\n')
}

export function bundleComment(head: Metrics, base: Metrics | null): string {
  const out = ['<!-- n5-quest:bundle -->']
  const s = head.bundle
  if (!s) return [...out, '### Bundle size', '', 'No build output — the build did not finish.'].join('\n')
  const b = base?.bundle
  out.push(`### Bundle size ${kb(s.gzip)} gzip${b ? ` (${signedKb(s.gzip - b.gzip)} vs \`main\` ${shortSha(base!)})` : ''}`, '')
  out.push('| File | Size | Gzip | Δ gzip |', '| --- | ---: | ---: | ---: |')
  const names = [...new Set([...Object.keys(s.files), ...Object.keys(b?.files ?? {})])].sort()
  for (const n of names) {
    const now = s.files[n], was = b?.files[n]
    if (!now) { out.push(`| \`${n}\` | removed | — | ${signedKb(-was!.gzip)} |`); continue }
    out.push(`| \`${n}\` | ${kb(now.raw)} | ${kb(now.gzip)} | ${!b ? '—' : was ? signedKb(now.gzip - was.gzip) : 'new'} |`)
  }
  out.push(`| **Total** | **${kb(s.raw)}** | **${kb(s.gzip)}** | ${b ? `**${signedKb(s.gzip - b.gzip)}**` : '—'} |`)
  if (s.fonts) out.push('', `Fonts (woff2, cached on demand, not counted above): ${kb(s.fonts)}`)
  if (!b) out.push('', 'No baseline from `main` yet.')
  return out.join('\n')
}

export function stepSummary(m: Metrics, base: Metrics | null): string {
  const out = [`## ${dot(m.status === 'success')} N5 Quest CI — \`${shortSha(m)}\``, '']
  out.push('| | Result | vs main |', '| --- | --- | --- |')
  const t = m.tests
  out.push(`| Tests | ${t ? `${dot(!t.failed)} ${t.passed}/${t.total} passed in ${t.seconds.toFixed(1)}s` : '🔴 did not run'} | ${t && base?.tests ? signed(t.total - base.tests.total, 0) + ' tests' : '—'} |`)
  const c = m.coverage
  out.push(`| Coverage | ${c ? `\`${bar(c.lines)}\` ${c.lines.toFixed(1)}% lines` : '—'} | ${c && base?.coverage ? signed(c.lines - base.coverage.lines) : '—'} |`)
  const s = m.bundle
  out.push(`| Bundle | ${s ? `${kb(s.gzip)} gzip (${kb(s.raw)} raw)` : '—'} | ${s && base?.bundle ? signedKb(s.gzip - base.bundle.gzip) : '—'} |`)
  const l = m.lighthouse
  if (l) {
    const score = (n: number) => `${n >= 90 ? '🟢' : n >= 50 ? '🟠' : '🔴'} ${n}`
    out.push(`| Lighthouse | Perf ${score(l.performance)} · A11y ${score(l.accessibility)} · Best ${score(l.bestPractices)} · SEO ${score(l.seo)} | ${base?.lighthouse ? signed(l.performance - base.lighthouse.performance, 0) + ' perf' : '—'} |`)
  } else out.push('| Lighthouse | — | — |')
  const p = m.pwa
  if (p) out.push(`| PWA | ${dot(p.manifest && p.icons && p.serviceWorker)} manifest ${p.manifest ? '✓' : '✗'} · icons 192/512 ${p.icons ? '✓' : '✗'} · service worker ${p.serviceWorker ? '✓' : '✗'} | |`)

  if (t) {
    out.push('', `### Tests by file`, '', '| File | Passed | Failed | Time |', '| --- | ---: | ---: | ---: |')
    for (const f of t.files) out.push(`| ${dot(!f.failed)} \`${f.name}\` | ${f.total - f.failed - f.skipped} | ${f.failed} | ${(f.seconds * 1000).toFixed(0)} ms |`)
    if (t.failures.length) {
      out.push('', '### Failed tests', '', '| Test | Why |', '| --- | --- |')
      for (const f of t.failures) out.push(`| \`${f.file}\` › ${f.name} | ${f.message.replace(/\|/g, '\\|')} |`)
    }
  }
  if (c) {
    out.push('', '<details><summary>Coverage by file</summary>', '', '| File | Lines |', '| --- | --- |')
    for (const [n, pct] of Object.entries(c.files).sort()) out.push(`| \`${n}\` | \`${bar(pct)}\` ${pct.toFixed(0)}% |`)
    out.push('', '</details>')
  }
  if (s) out.push('', '<details><summary>Bundle by file</summary>', '', bundleComment(m, base).split('\n').slice(3).join('\n'), '', '</details>')
  return out.join('\n')
}

export function historyEntry(m: Metrics): HistoryEntry {
  const { html: _html, ...lighthouse } = m.lighthouse ?? { html: '' }
  return {
    sha: m.sha, date: m.date,
    tests: m.tests?.total ?? 0, passed: m.tests?.passed ?? 0,
    coverage: m.coverage?.lines ?? null, gzip: m.bundle?.gzip ?? null,
    lighthouse: m.lighthouse ? (lighthouse as HistoryEntry['lighthouse']) : null,
  }
}

export function appendHistory(history: HistoryEntry[], entry: HistoryEntry, keep = 300): HistoryEntry[] {
  return [...history.filter((e) => e.sha !== entry.sha), entry].slice(-keep)
}

// The app is deployed under /<repo>/app/: every path in the built app must be relative, so a repo rename can't
// break it. Returns one line per absolute path in index.html (src/href) or the manifest (start_url, scope, icons).
export function pathProblems(html: string, manifestJson: string): string[] {
  const abs = (u: string) => u.startsWith('/') || /^https?:\/\/[^/]*github\.io\//.test(u)
  const out = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(abs).map(u => `index.html: ${u}`)
  const m = JSON.parse(manifestJson) as { start_url?: string; scope?: string; icons?: { src: string }[] }
  for (const k of ['start_url', 'scope'] as const) if (m[k] && abs(m[k]!)) out.push(`manifest ${k}: ${m[k]}`)
  for (const i of m.icons ?? []) if (abs(i.src)) out.push(`manifest icon: ${i.src}`)
  return out
}
