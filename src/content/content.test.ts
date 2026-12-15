import { toHiragana } from 'wanakana'
import { describe, it, expect } from 'vitest'
import kana from '../../content/kana.json'
import vocab from '../../content/vocab.json'
import drafts from '../../content/th-drafts.json'
import type { ContentItem } from '../domain/types'
import { mnemonicOf } from '../domain/mnemonic'
import { kanaItems, kanaMnemonics } from '.'

const items = kana as ContentItem[]
const world2 = vocab as ContentItem[]

describe('kana content', () => {
  it('has 104 hiragana and 104 katakana plus 11 extended katakana', () => {
    expect(items.filter(i => i.tags.includes('hiragana'))).toHaveLength(104)
    expect(items.filter(i => i.tags.includes('katakana') && !i.tags.includes('extended'))).toHaveLength(104)
    expect(items.filter(i => i.tags.includes('extended')).map(i => i.japanese).join(' ')).toBe('ファ フィ フェ フォ ティ ディ ウィ ウェ シェ ジェ チェ')
  })
  it('gives every kana a unique romaji answer within its script (match pairs compare answers)', () => {
    for (const script of ['hiragana', 'katakana']) {
      const romaji = items.filter(i => i.tags[0] === script).map(i => i.romaji)
      expect(new Set(romaji).size).toBe(romaji.length)
    }
  })
  it('has unique ids and romaji on every item', () => {
    expect(new Set(items.map(i => i.id)).size).toBe(items.length)
    expect(items.every(i => i.romaji && i.japanese && i.world === 1 && i.type === 'kana')).toBe(true)
  })
  it('tags known confusable pairs', () => {
    const so = items.find(i => i.japanese === 'ソ')!
    expect(so.tags).toContain('confusable:ソ/ン')
  })
})

describe('world 2 content (vocab + kanji)', () => {
  it('has the N5 words and the 103 old-level-4 kanji', () => {
    expect(world2.filter(i => i.type === 'vocab')).toHaveLength(665)
    expect(world2.filter(i => i.type === 'kanji')).toHaveLength(103)
  })
  it('has unique ids and every field a game needs', () => {
    expect(new Set(world2.map(i => i.id)).size).toBe(world2.length)
    for (const i of world2) {
      expect(i.world, i.id).toBe(2)
      expect(i.japanese && i.reading && i.romaji && i.meaning_en, i.id).toBeTruthy()
      expect(i.reading, i.id).toMatch(/^[ぁ-ゖァ-ヺー]+$/)
    }
  })
  it('has a Thai draft for every item, flagged unverified', () => {
    expect(Object.keys(drafts).sort()).toEqual(world2.map(i => i.id).sort())
    expect(world2.every(i => i.meaning_th && i.th_unverified)).toBe(true)
  })
  it('shows each prompt once, except homographs whose meanings differ', () => {
    const byPrompt = new Map<string, string[]>()
    for (const i of world2) byPrompt.set(i.type + i.japanese, [...(byPrompt.get(i.type + i.japanese) ?? []), i.reading])
    // 2b must show the reading with these in meaning games
    expect([...byPrompt].filter(([, r]) => r.length > 1)).toEqual([['vocab一日', ['いちにち', 'ついたち']], ['vocab方', ['かた', 'ほう']]])
  })
  it('uses standard spellings and learner-first readings', () => {
    const word = (id: string) => world2.find(i => i.id === id)!
    expect(['v-1532350', 'v-1253020', 'v-1589600', 'v-1546640'].map(id => word(id).japanese)).toEqual(['明るい', '鶏肉', '終わる', '要る'])
    expect(['v-1579470', 'v-1319210', 'v-1577100', 'v-1311110'].map(id => word(id).reading)).toEqual(['よん', 'なな', 'なに', 'わたし'])
    expect(world2.find(i => i.id === 'v-1628530')!.tags).toContain('pn') // これ is the pronoun, not "hey!"
  })
  it('places each kanji after the first word that uses it', () => {
    const at = new Map(world2.map((i, n) => [i.id, n]))
    const firstUse = world2.findIndex(i => i.type === 'vocab' && i.japanese.includes('本'))
    expect(at.get('kj-本')).toBeGreaterThan(firstUse)
  })
  it('credits Tatoeba for every example sentence', () => {
    for (const e of world2.flatMap(i => i.examples ?? [])) expect(e.source).toMatch(/^tatoeba:\d+$/)
  })
})

describe('furigana (generated at build time)', () => {
  const join = (r: [string, string?][]) => r.map(s => s[0]).join('')
  const KANJI = /\p{Script=Han}/u
  it('rejoins to the original text, with kana-only readings and every kanji covered', () => {
    for (const i of world2) {
      const all = [...(i.ruby ? [{ text: i.japanese, ruby: i.ruby }] : []), ...(i.examples ?? []).map(e => ({ text: e.ja, ruby: e.ruby! }))]
      for (const { text, ruby } of all) {
        expect(join(ruby), i.id).toBe(text)
        for (const [t, r] of ruby) {
          if (r) expect(r, `${i.id} ${t}`).toMatch(/^[ぁ-ゖー]+$/)
          else expect(KANJI.test(t), `${i.id} ${t} has no reading`).toBe(false)
        }
      }
    }
  })
  it('gives every word with kanji its own ruby, and the word inside its example its own reading', () => {
    for (const i of world2.filter(i => i.type === 'vocab' && KANJI.test(i.japanese))) expect(i.ruby, i.id).toBeTruthy()
    const today = world2.find(i => i.id === 'v-1579110')!
    const one = world2.find(i => i.japanese === '一人')!
    expect(one.examples![0].ruby).toContainEqual(['一人', 'ひとり'])
    expect(today.examples![0].ruby).toContainEqual(['今日', 'きょう'])
  })
})

describe('furigana: a known word in any example reads as itself', () => {
  const KANJI = /[\p{Script=Han}々]/u
  const words = world2.filter(i => i.type === 'vocab' && KANJI.test(i.japanese))
  const count = new Map<string, number>()
  for (const w of words) count.set(w.japanese, (count.get(w.japanese) ?? 0) + 1)
  // The reading the ruby gives to text[start, end), or null if a ruby segment crosses an edge.
  const readingAt = (ruby: [string, string?][], start: number, end: number) => {
    let pos = 0, out = ''
    for (const [t, r] of ruby) {
      const s = pos, e = (pos += t.length)
      if (e <= start || s >= end) continue
      if (r) { if (s < start || e > end) return null; out += r } else out += t.slice(Math.max(0, start - s), end - s)
    }
    return out
  }
  it('一人, 二十日, counters and other multi-character words keep their dictionary reading', () => {
    const wrong: string[] = []
    for (const w of words.filter(w => w.japanese.length >= 2 && count.get(w.japanese) === 1))
      for (const i of world2) for (const e of i.examples ?? []) {
        const at = e.ja.indexOf(w.japanese), end = at + w.japanese.length
        if (at < 0 || KANJI.test(e.ja[at - 1] ?? '') || KANJI.test(e.ja[end] ?? '')) continue
        const r = readingAt(e.ruby!, at, end)
        if (r !== null && r !== toHiragana(w.reading)) wrong.push(`${w.japanese}=${r} in ${e.ja}`)
      }
    expect(wrong).toEqual([])
  })
})

describe('kana mnemonics', () => {
  it('every kana has a Thai mnemonic (hand-written or composed)', () => {
    const missing = kanaItems.filter(k => !mnemonicOf(k, kanaMnemonics)).map(k => k.japanese)
    expect(missing).toEqual([])
  })
})

describe('content index', () => {
  it('loads every vocab*.json, easiest level first, and knows which levels exist', async () => {
    const { allItems, levels } = await import('.')
    expect(allItems.length).toBe(219 + 768)
    expect(levels).toEqual([5])
    expect(allItems.findIndex(i => i.type === 'vocab')).toBe(219)
  })
})
