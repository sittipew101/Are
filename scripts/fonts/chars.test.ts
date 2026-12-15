import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { appTexts, fontCharset, requiredChars } from './chars.ts'

describe('requiredChars', () => {
  it('collects unique visible characters, sorted, without whitespace or emoji', () => {
    expect(requiredChars(['ねこ 猫\n', 'ねこ🔊 A'])).toBe('Aこね猫')
  })
})

describe('fontCharset', () => {
  it('adds ASCII, full kana and Thai blocks so typed text and fixes always render', () => {
    const set = fontCharset('猫')
    for (const c of ['猫', 'A', '~', 'ゔ', 'ヺ', '。', 'ฟ', '๙', 'Ａ']) expect(set).toContain(c)
    expect(set).not.toContain('犬')
  })
})

describe('shipped font subset', () => {
  it('covers every character used in content and UI (run `npm run fonts` after adding text)', () => {
    const manifest = 'src/fonts/chars.txt'
    expect(existsSync(manifest)).toBe(true)
    const have = new Set(readFileSync(manifest, 'utf8'))
    const missing = [...requiredChars(appTexts('.'))].filter(c => !have.has(c))
    expect(missing.join('')).toBe('')
  })
})
