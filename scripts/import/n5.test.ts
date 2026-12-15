import { describe, expect, it } from 'vitest'
import { parseCsv, groupRows, vocabItem, kanjiItem, pickExample, syllabusOrder, applyDrafts, primaryKanjiReadings, type JmWord, type KdChar } from './n5.ts'

const word = (over: Partial<JmWord> = {}): JmWord => ({
  id: '1578150',
  kanji: [{ text: '九', common: true, tags: [] }],
  kana: [
    { text: 'きゅう', common: true, tags: [], appliesToKanji: ['*'] },
    { text: 'く', common: true, tags: [], appliesToKanji: ['*'] },
    { text: 'ここのつ', common: false, tags: ['ik'], appliesToKanji: ['*'] },
    { text: 'キュウ', common: false, tags: ['sk'], appliesToKanji: ['*'] },
    { text: 'きゅ', common: false, tags: ['rk'], appliesToKanji: ['*'] },
    { text: 'クー', common: false, tags: [], appliesToKanji: ['*'] },
  ],
  sense: [{
    partOfSpeech: ['num'], misc: [],
    examples: [
      { source: { type: 'tatoeba', value: '111' }, text: '九', sentences: [{ lang: 'jpn', text: '九時に会いましょう、駅の前で。' }, { lang: 'eng', text: "Let's meet at nine." }] },
      { source: { type: 'tatoeba', value: '222' }, text: '九', sentences: [{ lang: 'jpn', text: '九つあります。' }, { lang: 'eng', text: 'There are nine.' }] },
    ],
  }],
  ...over,
})

describe('parseCsv', () => {
  it('reads rows with empty fields and quoted commas', () => {
    expect(parseCsv('jmdict_seq,kana,kanji,waller_definition\n1,あう,会う,to meet\n2,これ,,"this, this one"\n')).toEqual([
      { jmdict_seq: '1', kana: 'あう', kanji: '会う', waller_definition: 'to meet' },
      { jmdict_seq: '2', kana: 'これ', kanji: '', waller_definition: 'this, this one' },
    ])
  })
})

describe('groupRows', () => {
  it('merges rows of the same JMdict entry, keeping list order', () => {
    const g = groupRows([
      { jmdict_seq: '9', kana: 'きゅう', kanji: '九', waller_definition: 'Nine' },
      { jmdict_seq: '1', kana: 'あう', kanji: '会う', waller_definition: 'to meet' },
      { jmdict_seq: '9', kana: 'く', kanji: '九', waller_definition: 'Nine' },
    ])
    expect(g.map(r => [r.seq, r.kana])).toEqual([['9', ['きゅう', 'く']], ['1', ['あう']]])
  })
})

describe('vocabItem', () => {
  const item = vocabItem({ seq: '1578150', kana: ['きゅう', 'く'], kanji: '九', gloss: 'Nine' }, word())
  it('uses the kanji form, first kana and Waller gloss (lowercased)', () => {
    expect(item).toMatchObject({ id: 'v-1578150', type: 'vocab', world: 2, japanese: '九', reading: 'きゅう', romaji: 'kyuu', meaning_en: 'nine', jlpt_level: 5 })
  })
  it('accepts other listed readings but not search-only, irregular, rare or katakana ones', () => {
    expect(item.alt_readings).toEqual(['く'])
  })
  it('keeps the shortest example with its Tatoeba id', () => {
    expect(item.examples).toEqual([{ ja: '九つあります。', en: 'There are nine.', source: 'tatoeba:222' }])
  })
  it('tags part of speech and usually-kana words', () => {
    expect(item.tags).toEqual(['vocab', 'num'])
    const uk = vocabItem({ seq: '1', kana: ['これ'], kanji: '此れ', gloss: 'this' }, word({ sense: [{ partOfSpeech: ['pn'], misc: ['uk'], examples: [] }] }))
    expect(uk.japanese).toBe('これ')
    expect(uk.tags).toContain('usually-kana')
  })
  it('keeps "TV"-style glosses as written', () => {
    expect(vocabItem({ seq: '2', kana: ['テレビ'], kanji: '', gloss: 'TV' }, word()).meaning_en).toBe('TV')
  })
})

describe('pickExample', () => {
  it('returns undefined when no sentence is short enough', () => {
    const long = 'あ'.repeat(40)
    expect(pickExample(word({ sense: [{ partOfSpeech: [], misc: [], examples: [{ source: { type: 'tatoeba', value: '1' }, text: '', sentences: [{ lang: 'jpn', text: long }, { lang: 'eng', text: 'x' }] }] }] }))).toBeUndefined()
  })
})

const kd = (over: Partial<KdChar> = {}): KdChar => ({
  literal: '食',
  misc: { jlptLevel: 4, frequency: 328, strokeCounts: [9] },
  readingMeaning: { groups: [{
    readings: [{ type: 'pinyin', value: 'shi2' }, { type: 'ja_on', value: 'ショク' }, { type: 'ja_on', value: 'ジキ' }, { type: 'ja_kun', value: 'く.う' }, { type: 'ja_kun', value: 'た.べる' }, { type: 'ja_kun', value: '-く.らう' }],
    meanings: [{ lang: 'en', value: 'eat' }, { lang: 'en', value: 'food' }, { lang: 'fr', value: 'manger' }, { lang: 'en', value: 'meal' }, { lang: 'en', value: 'fourth' }],
  }] },
  ...over,
})

describe('kanjiItem', () => {
  const k = kanjiItem(kd())
  it('lists on (katakana) and kun (with okurigana) readings', () => {
    expect(k.kanji_readings).toEqual({ on: ['ショク', 'ジキ'], kun: ['く.う', 'た.べる', 'く.らう'] })
  })
  it('accepts on in hiragana and kun stems when typed', () => {
    expect(k).toMatchObject({ id: 'kj-食', type: 'kanji', world: 2, japanese: '食', reading: 'く', romaji: 'ku' })
    expect(k.alt_readings).toEqual(['た', 'しょく', 'じき'])
  })
  it('keeps the first three English meanings', () => {
    expect(k.meaning_en).toBe('eat, food, meal')
    expect(k.tags).toEqual(['kanji', 'strokes-9'])
  })
  it('falls back to on reading when there is no kun', () => {
    const on = kanjiItem(kd({ literal: '円', readingMeaning: { groups: [{ readings: [{ type: 'ja_on', value: 'エン' }], meanings: [{ lang: 'en', value: 'yen' }] }] } }))
    expect([on.reading, on.alt_readings]).toEqual(['えん', []])
  })
})

describe('syllabusOrder', () => {
  const v = (id: string, japanese: string, n: number, pos = 'n') => ({ item: { id, japanese, tags: ['vocab', pos] } as never, examples: n })
  it('interleaves parts of speech (noun, noun, verb, adjective, other), each by example count', () => {
    const order = syllabusOrder([
      v('v-v1', 'a', 99, 'v5u'), v('v-v2', 'b', 50, 'v1'), v('v-n1', 'c', 10), v('v-n2', 'd', 20), v('v-n3', 'e', 5),
      v('v-a1', 'f', 1, 'adj-i'), v('v-o1', 'g', 7, 'adv'),
    ], [])
    expect(order.map(i => i.id)).toEqual(['v-n2', 'v-n1', 'v-v1', 'v-a1', 'v-o1', 'v-n3', 'v-v2'])
  })
  it('puts each kanji after its first word and unused kanji last by frequency', () => {
    const order = syllabusOrder(
      [v('v-a', 'あう', 1), v('v-b', '日本', 9), v('v-c', '本', 9)],
      [{ item: { id: 'kj-本', japanese: '本' } as never, frequency: 10 }, { item: { id: 'kj-日', japanese: '日' } as never, frequency: 1 }, { item: { id: 'kj-七', japanese: '七' } as never, frequency: 5 }, { item: { id: 'kj-九', japanese: '九' } as never, frequency: 2 }],
    )
    expect(order.map(i => i.id)).toEqual(['v-b', 'kj-日', 'kj-本', 'v-c', 'v-a', 'kj-九', 'kj-七'])
  })
})

describe('applyDrafts', () => {
  it('adds Thai drafts flagged unverified and reports missing ones', () => {
    const items = [{ id: 'v-1' }, { id: 'v-2' }] as never[]
    const { items: out, missing } = applyDrafts(items, { 'v-1': 'เจอ', 'v-9': 'x' })
    expect(out[0]).toMatchObject({ meaning_th: 'เจอ', th_unverified: true })
    expect(missing).toEqual(['v-2'])
  })
})

describe('primaryKanjiReadings', () => {
  it('uses the reading of the single-kanji word, else the first on reading', () => {
    const items = [
      { id: 'v-1', type: 'vocab', japanese: '本', reading: 'ほん' },
      { id: 'kj-本', type: 'kanji', japanese: '本', reading: 'もと', romaji: 'moto', alt_readings: ['ほん'], kanji_readings: { on: ['ホン'], kun: ['もと'] } },
      { id: 'kj-話', type: 'kanji', japanese: '話', reading: 'はな', romaji: 'hana', alt_readings: ['はなし', 'わ'], kanji_readings: { on: ['ワ'], kun: ['はな.す', 'はなし'] } },
    ] as never[]
    const [, hon, wa] = primaryKanjiReadings(items) as { reading: string; romaji: string; alt_readings: string[] }[]
    expect([hon.reading, hon.romaji, hon.alt_readings]).toEqual(['ほん', 'hon', ['もと']])
    expect([wa.reading, wa.alt_readings]).toEqual(['わ', ['はな', 'はなし']])
  })
})
