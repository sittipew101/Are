import { describe, expect, it } from 'vitest'
import {
  parseJunit, parseCoverage, assetKey, parseLighthouse, pathProblems,
  coverageComment, bundleComment, appendHistory, type Metrics,
} from './metrics.ts'

const junit = `<?xml version="1.0" encoding="UTF-8" ?>
<testsuites name="vitest tests" tests="3" failures="1" errors="0" time="0.5">
  <testsuite name="src/a.test.ts" timestamp="x" hostname="h" tests="2" failures="0" errors="0" skipped="0" time="0.2">
    <testcase classname="src/a.test.ts" name="one" time="0.1"></testcase>
    <testcase classname="src/a.test.ts" name="two" time="0.1"></testcase>
  </testsuite>
  <testsuite name="src/b.test.ts" timestamp="x" hostname="h" tests="1" failures="1" errors="0" skipped="0" time="0.3">
    <testcase classname="src/b.test.ts" name="bad &amp; sad" time="0.3"><failure message="expected 1 to be 2" type="AssertionError">x</failure></testcase>
  </testsuite>
</testsuites>`

describe('parseJunit', () => {
  it('counts per file and lists failures', () => {
    const t = parseJunit(junit)
    expect(t).toMatchObject({ total: 3, passed: 2, failed: 1, skipped: 0 })
    expect(t.files).toEqual([
      { name: 'src/a.test.ts', total: 2, failed: 0, skipped: 0, seconds: 0.2 },
      { name: 'src/b.test.ts', total: 1, failed: 1, skipped: 0, seconds: 0.3 },
    ])
    expect(t.failures).toEqual([{ file: 'src/b.test.ts', name: 'bad & sad', message: 'expected 1 to be 2' }])
  })
})

describe('parseCoverage', () => {
  it('reads totals and relative per-file line %', () => {
    const c = parseCoverage({
      total: { lines: { pct: 81.25 }, statements: { pct: 80 }, functions: { pct: 70 }, branches: { pct: 60 } },
      '/repo/src/x.ts': { lines: { pct: 100 } },
    }, '/repo')
    expect(c).toEqual({ lines: 81.25, statements: 80, functions: 70, branches: 60, files: { 'src/x.ts': 100 } })
  })
})

describe('assetKey', () => {
  it('drops the content hash so files compare across builds', () => {
    expect(assetKey('assets/index-BxYz12_A.js')).toBe('assets/index.js')
    expect(assetKey('assets/workbox-window.prod.es5-Cd7_0pQa.js')).toBe('assets/workbox-window.prod.es5.js')
    expect(assetKey('index.html')).toBe('index.html')
  })
})

describe('parseLighthouse', () => {
  it('uses the representative run and scales to 0–100', () => {
    const lh = parseLighthouse([
      { isRepresentativeRun: false, htmlPath: 'a.html', summary: { performance: 0.1, accessibility: 0.1, 'best-practices': 0.1, seo: 0.1 } },
      { isRepresentativeRun: true, htmlPath: 'b.html', summary: { performance: 0.93, accessibility: 1, 'best-practices': 0.96, seo: 0.9 } },
    ])
    expect(lh).toEqual({ performance: 93, accessibility: 100, bestPractices: 96, seo: 90, html: 'b.html' })
  })
})

const base: Metrics = {
  sha: 'aaaaaaa', date: '2026-12-14T00:00:00Z', status: 'success', runUrl: '',
  tests: null, lighthouse: null, pwa: null,
  coverage: { lines: 80, statements: 80, functions: 80, branches: 80, files: { 'src/a.ts': 90, 'src/b.ts': 50, 'src/gone.ts': 10 } },
  bundle: { gzip: 100_000, raw: 300_000, fonts: 0, files: { 'assets/index.js': { raw: 300_000, gzip: 100_000 } } },
}
const head: Metrics = {
  ...base, sha: 'bbbbbbb',
  coverage: { lines: 82.5, statements: 80, functions: 80, branches: 80, files: { 'src/a.ts': 90, 'src/b.ts': 60, 'src/new.ts': 100 } },
  bundle: { gzip: 102_048, raw: 306_000, fonts: 0, files: { 'assets/index.js': { raw: 306_000, gzip: 102_048 } } },
}

describe('coverageComment', () => {
  it('shows the total delta and only files that changed', () => {
    const md = coverageComment(head, base)
    expect(md).toContain('<!-- n5-quest:coverage -->')
    expect(md).toContain('82.5%')
    expect(md).toContain('+2.5')
    expect(md).toContain('src/b.ts')
    expect(md).toContain('src/new.ts')
    expect(md).toContain('src/gone.ts')
    expect(md).not.toContain('src/a.ts')
  })
  it('says there is no baseline yet', () => {
    expect(coverageComment(head, null)).toContain('No baseline')
  })
})

describe('bundleComment', () => {
  it('shows gzip size change per file', () => {
    const md = bundleComment(head, base)
    expect(md).toContain('<!-- n5-quest:bundle -->')
    expect(md).toContain('assets/index.js')
    expect(md).toContain('+2.0 KB')
  })
})

describe('appendHistory', () => {
  it('replaces the same sha and keeps the newest entries', () => {
    const one = { sha: 'a', date: '1', tests: 1, passed: 1, coverage: 1, gzip: 1, lighthouse: null }
    const h = appendHistory([one, { ...one, sha: 'b' }], { ...one, sha: 'a', tests: 9 }, 2)
    expect(h.map((e) => [e.sha, e.tests])).toEqual([['b', 1], ['a', 9]])
    expect(appendHistory(h, { ...one, sha: 'c' }, 2).map((e) => e.sha)).toEqual(['a', 'c'])
  })
})

describe('pathProblems (the built app must work under any repo name)', () => {
  const html = '<link href="./assets/a.css"><script src="./assets/a.js"></script>'
  const manifest = JSON.stringify({ start_url: './', scope: './', icons: [{ src: 'icon-192.png' }] })
  it('accepts relative paths only', () => {
    expect(pathProblems(html, manifest)).toEqual([])
  })
  it('flags absolute or repo-specific paths in index.html and the manifest', () => {
    expect(pathProblems('<script src="/Are/assets/a.js"></script>', manifest)).toEqual(['index.html: /Are/assets/a.js'])
    expect(pathProblems(html, JSON.stringify({ start_url: '/Are/app/', scope: './', icons: [{ src: '/icon.png' }] })))
      .toEqual(['manifest start_url: /Are/app/', 'manifest icon: /icon.png'])
  })
})
