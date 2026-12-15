import { describe, expect, it } from 'vitest'
import { lookAlike, mnemonicOf, relatedWords } from './mnemonic'
import type { ContentItem } from './types'

const item = (o: Partial<ContentItem>): ContentItem =>
  ({ id: 'x', type: 'kana', world: 1, japanese: '', reading: '', romaji: '', meaning_en: '', tags: [], jlpt_level: 5, ...o })
const drafts = { か: 'อีกาเกาะคาน', フ: 'ฟุ', き: 'กุญแจ' }

describe('mnemonicOf', () => {
  it('uses the hand-written draft for a basic kana', () => {
    expect(mnemonicOf(item({ japanese: 'か', romaji: 'ka' }), drafts)).toBe('อีกาเกาะคาน')
  })
  it('composes voiced and p-sound kana from their base', () => {
    expect(mnemonicOf(item({ japanese: 'が', romaji: 'ga' }), drafts)).toBe('か + ゛ (เสียงก้อง) → ga')
    expect(mnemonicOf(item({ japanese: 'ぱ', romaji: 'pa' }), drafts)).toBe('は + ゜ (เสียง p) → pa')
  })
  it('composes combined and extended kana from big + small kana', () => {
    expect(mnemonicOf(item({ japanese: 'きゃ', romaji: 'kya' }), drafts)).toBe('き + ゃ ตัวเล็ก → อ่านควบเป็นเสียงเดียว kya')
    expect(mnemonicOf(item({ japanese: 'ファ', romaji: 'fa' }), drafts)).toBe('フ + ァ ตัวเล็ก → อ่านควบเป็นเสียงเดียว fa')
  })
  it('has none for words and kanji', () => {
    expect(mnemonicOf(item({ type: 'vocab', japanese: 'か' }), drafts)).toBeUndefined()
  })
})

describe('lookAlike', () => {
  const sa = item({ id: 'h-sa', japanese: 'さ', tags: ['confusable:き/さ', 'confusable:さ/ち'] })
  const ki = item({ id: 'h-ki', japanese: 'き', tags: ['confusable:き/さ'] })
  const chi = item({ id: 'h-chi', japanese: 'ち' })
  it('returns the other kana of each confusable pair tagged on this one', () => {
    expect(lookAlike(sa, [sa, ki, chi]).map(i => i.id)).toEqual(['h-ki', 'h-chi'])
    expect(lookAlike(ki, [sa, ki, chi]).map(i => i.id)).toEqual(['h-sa'])
  })
})

describe('relatedWords', () => {
  const day = item({ id: 'kj-日', type: 'kanji', japanese: '日' })
  const words = ['日曜日', '毎日', '今日', '月', '日本'].map((j, n) => item({ id: `v-${n}`, type: 'vocab', japanese: j }))
  it('lists up to 3 words containing the kanji, shortest first', () => {
    expect(relatedWords(day, [day, ...words]).map(w => w.japanese)).toEqual(['毎日', '今日', '日本'])
  })
})
