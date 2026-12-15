import { describe, expect, it } from 'vitest'
import { answerOf, homographsOf, listenAnswer, listenPool, poolFor, promptOf } from './prompt'
import type { ContentItem } from './types'

const item = (o: Partial<ContentItem>): ContentItem =>
  ({ id: 'x', type: 'vocab', world: 2, japanese: '', reading: '', romaji: '', meaning_en: '', tags: [], jlpt_level: 5, ...o })

const a = item({ id: 'h-a', type: 'kana', world: 1, japanese: 'あ', romaji: 'a' })
const cat = item({ id: 'v-1', japanese: '猫', reading: 'ねこ', meaning_en: 'cat', meaning_th: 'แมว' })
const dog = item({ id: 'v-2', japanese: '犬', reading: 'いぬ', meaning_en: 'dog' })
const day1 = item({ id: 'v-3', japanese: '一日', reading: 'ついたち', meaning_th: 'วันที่ 1' })
const day = item({ id: 'v-4', japanese: '一日', reading: 'いちにち', meaning_th: 'หนึ่งวัน' })
const kj = item({ id: 'kj-猫', type: 'kanji', japanese: '猫', reading: 'ねこ', meaning_th: 'แมว (คันจิ)' })

describe('answerOf', () => {
  it('is romaji for kana and the meaning for words and kanji: your fix, else Thai draft, else English', () => {
    expect(answerOf(a)).toBe('a')
    expect(answerOf(cat)).toBe('แมว')
    expect(answerOf(dog)).toBe('dog')
    expect(answerOf(cat, new Map([['v-1', 'น้องแมว']]))).toBe('น้องแมว')
  })
})

describe('homographs', () => {
  it('finds words of the same type written alike and shows their reading in the prompt', () => {
    const h = homographsOf([cat, dog, day1, day, kj])
    expect([...h]).toEqual(['vocab:一日'])
    expect(promptOf(day1, h)).toBe('一日（ついたち）')
    expect(promptOf(cat, h)).toBe('猫')
    expect(promptOf(kj, h)).toBe('猫')
  })
})

describe('poolFor', () => {
  it('kana distractors come from the same script and group (e.g. combos vs combos), not all kana', () => {
    const k = (id: string, romaji: string, tags: string[]) => item({ id, type: 'kana', world: 1, romaji, tags })
    const combos = ['kya', 'kyu', 'kyo', 'sha', 'shu'].map(r => k(`h-${r}`, r, ['hiragana', 'combo']))
    const basic = ['ku', 'ka', 'ki'].map(r => k(`h-${r}`, r, ['hiragana', 'basic']))
    const kata = k('k-kya', 'kya', ['katakana', 'combo'])
    expect(poolFor([...combos, ...basic, kata], combos[0])).toEqual(['kya', 'kyu', 'kyo', 'sha', 'shu'])
    // a group too small for 3 distractors falls back to every kana
    expect(poolFor([...combos, ...basic, kata], basic[0])).toHaveLength(9)
  })
  it('draws distractors from the same item type only', () => {
    expect(poolFor([a, cat, dog, kj], cat)).toEqual(['แมว', 'dog'])
    expect(poolFor([a, cat, dog, kj], a)).toEqual(['a'])
  })
})

describe('listenChoices (listen-and-choose)', () => {
  const hi = (id: string, ja: string, romaji: string) => item({ id, type: 'kana', world: 1, japanese: ja, reading: ja, romaji, tags: ['hiragana'] })
  const ji = hi('h-ji', 'じ', 'ji'), dji = hi('h-dji', 'ぢ', 'ji (di)'), wo = hi('h-wo', 'を', 'wo'), o = hi('h-o', 'お', 'o'), ki = hi('h-ki', 'き', 'ki'), sa = hi('h-sa', 'さ', 'sa')
  const KA = item({ id: 'k-ka', type: 'kana', world: 1, japanese: 'カ', reading: 'カ', romaji: 'ka', tags: ['katakana'] })
  it('kana: the answer is the glyph; distractors are the same script and never sound the same', () => {
    expect(listenAnswer(ji)).toBe('じ')
    expect(listenPool([ji, dji, ki, sa, KA], ji)).toEqual(['き', 'さ'])
    expect(listenPool([wo, o, ki], o)).toEqual(['き'])
  })
  it('words: the answer is the meaning; homophones (はし 橋/箸) are left out', () => {
    const bridge = item({ id: 'v-b', japanese: '橋', reading: 'はし', romaji: 'hashi', meaning_th: 'สะพาน' })
    const chop = item({ id: 'v-c', japanese: '箸', reading: 'はし', romaji: 'hashi', meaning_th: 'ตะเกียบ' })
    expect(listenAnswer(bridge)).toBe('สะพาน')
    expect(listenPool([bridge, chop, cat, dog], bridge)).toEqual(['แมว', 'dog'])
  })
})
