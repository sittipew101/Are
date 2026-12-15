import { describe, expect, it } from 'vitest'
import { canType, checkReading, previewKana } from './reading'
import type { ContentItem } from './types'

const item = (japanese: string, reading: string, alt?: string[], type: ContentItem['type'] = 'vocab'): ContentItem =>
  ({ id: 'x', type, world: 2, japanese, reading, alt_readings: alt, romaji: '', meaning_en: '', tags: [], jlpt_level: 5 })

const ok = (input: string, i: ContentItem) => checkReading(input, i)

describe('checkReading (PEDAGOGY §10.6 edge cases)', () => {
  it('long vowels must be typed as written: とおい is tooi, not toui; こうこう is koukou, not kookoo', () => {
    expect(ok('tooi', item('遠い', 'とおい'))).toEqual({ ok: true })
    expect(ok('toui', item('遠い', 'とおい')).ok).toBe(false)
    expect(ok('koukou', item('高校', 'こうこう'))).toEqual({ ok: true })
    expect(ok('kookoo', item('高校', 'こうこう')).ok).toBe(false)
  })
  it('small っ is a doubled consonant: kitte is きって, kite is not', () => {
    expect(ok('kitte', item('切手', 'きって'))).toEqual({ ok: true })
    expect(ok('kite', item('切手', 'きって')).ok).toBe(false)
  })
  it("ん before a vowel or y: kin'youbi and kinnyoubi are right; kinyoubi is accepted with a hint", () => {
    const fri = item('金曜日', 'きんようび')
    expect(ok("kin'youbi", fri)).toEqual({ ok: true })
    expect(ok('kinnyoubi', fri)).toEqual({ ok: true })
    expect(ok('kinyoubi', fri)).toEqual({ ok: true, hint: 'n' })
  })
  it('accepts every valid reading: 四 is よん or し; 一日 (the 1st) is ついたち', () => {
    const four = item('四', 'よん', ['し', 'よ'])
    expect(ok('yon', four).ok && ok('shi', four).ok).toBe(true)
    expect(ok('go', four).ok).toBe(false)
    expect(ok('tsuitachi', item('一日', 'ついたち')).ok).toBe(true)
  })
  it('accepts kana typed with an IME (hiragana or katakana), ignoring spaces and case', () => {
    expect(ok('きって', item('切手', 'きって')).ok).toBe(true)
    expect(ok(' KITTE ', item('切手', 'きって')).ok).toBe(true)
    expect(ok('キッテ', item('切手', 'きって')).ok).toBe(true)
  })
  it('katakana long-vowel marks: コーヒー accepts ko-hi- and koohii', () => {
    const coffee = item('コーヒー', 'コーヒー')
    expect(ok('ko-hi-', coffee).ok && ok('koohii', coffee).ok).toBe(true)
    expect(ok('kohi', coffee).ok).toBe(false)
  })
  it('nn for every ん (IME habit) and full-width romaji are accepted', () => {
    expect(ok('honn', item('本', 'ほん')).ok).toBe(true)
    expect(ok('sennsei', item('先生', 'せんせい')).ok).toBe(true)
    expect(ok('shinnbunn', item('新聞', 'しんぶん')).ok).toBe(true)
    expect(ok('ｋｉｎｙｏｕｂｉ', item('金曜日', 'きんようび'))).toEqual({ ok: true, hint: 'n' })
  })
  it('an empty answer is wrong', () => {
    expect(ok('  ', item('切手', 'きって')).ok).toBe(false)
  })
})

describe('previewKana', () => {
  it('shows hiragana as you type, katakana for katakana words, and keeps a trailing n editable', () => {
    expect(previewKana('kin', item('金', 'きん'))).toBe('きn')
    expect(previewKana('ko-hi-', item('コーヒー', 'コーヒー'))).toBe('コーヒー')
  })
})

describe('canType', () => {
  const review = { state: 2 } as never, learning = { state: 1 } as never
  it('only kanji and words written with kanji, and only once the card is in Review', () => {
    expect(canType(item('切手', 'きって'), review)).toBe(true)
    expect(canType(item('日', 'にち', [], 'kanji'), review)).toBe(true)
    expect(canType(item('切手', 'きって'), learning)).toBe(false)
    expect(canType(item('コーヒー', 'コーヒー'), review)).toBe(false)
    expect(canType(item('か', 'か', [], 'kana'), review)).toBe(false)
    expect(canType(item('切手', 'きって'), undefined)).toBe(false)
  })
})
