import { describe, expect, it } from 'vitest'
import { answerOf, homographsOf, poolFor, promptOf } from './prompt'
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
  it('draws distractors from the same item type only', () => {
    expect(poolFor([a, cat, dog, kj], cat)).toEqual(['แมว', 'dog'])
    expect(poolFor([a, cat, dog, kj], a)).toEqual(['a'])
  })
})
