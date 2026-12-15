import { describe, expect, it } from 'vitest'
import { parseCsv, groupRows, vocabItem, kanjiItem, pickExample, syllabusOrder, applyDrafts, primaryKanjiReadings, fixRows, vocabItems, type JmWord, type KdChar } from './n5.ts'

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

describe('review fixes', () => {
  const jw = (kanji: JmWord['kanji'], kana: string[], senses: JmWord['sense'] = [{ partOfSpeech: ['v5r'], misc: [], examples: [] }]): JmWord =>
    ({ id: '1', kanji, kana: kana.map(text => ({ text, common: true, tags: [], appliesToKanji: ['*'] })), sense: senses })

  it('shows the standard kanji spelling, not a search-only/rare/old one from the list', () => {
    const w = jw([{ text: '明るい', common: true, tags: [] }, { text: '明い', common: false, tags: ['sK'] }], ['あかるい'])
    expect(vocabItem({ seq: '1', kana: ['あかるい'], kanji: '明い', gloss: 'bright' }, w).japanese).toBe('明るい')
    const old = jw([{ text: '終わる', common: true, tags: [] }, { text: '終る', common: false, tags: [] }], ['おわる'])
    expect(vocabItem({ seq: '1', kana: ['おわる'], kanji: '終る', gloss: 'to finish' }, old).japanese).toBe('終わる')
  })

  it('keeps the list reading, except the overrides learners expect (毎月 → まいつき, 四 → よん)', () => {
    const w = jw([{ text: '毎月', common: true, tags: [] }], ['まいつき', 'まいげつ'])
    const i = vocabItem({ seq: '1584350', kana: ['まいげつ'], kanji: '毎月', gloss: 'every month' }, w)
    expect([i.reading, i.alt_readings]).toEqual(['まいつき', ['まいげつ']])
    expect(vocabItem({ seq: '1202150', kana: ['みんな'], kanji: '', gloss: 'everyone' }, jw([], ['みな', 'みんな'])).reading).toBe('みんな')
    expect(vocabItem({ seq: '1579470', kana: ['し', 'よん'], kanji: '四', gloss: 'Four' }, jw([{ text: '四', common: true, tags: [] }], ['し', 'よん'])).reading).toBe('よん')
  })
  it('keeps the list spelling when it is a common one, never a full-width digit form', () => {
    const w = jw([{ text: '５日', common: true, tags: [] }, { text: '五日', common: true, tags: [] }], ['いつか'])
    expect(vocabItem({ seq: '1', kana: ['いつか'], kanji: '五日', gloss: 'fifth day' }, w).japanese).toBe('五日')
  })
  it('accepts only katakana readings for katakana words', () => {
    const w = jw([{ text: '釦', common: false, tags: [] }], ['ボタン', 'ぼたん'])
    expect(vocabItem({ seq: '1', kana: ['ボタン'], kanji: '', gloss: 'button' }, w).alt_readings).toBeUndefined()
  })

  it('fixes rows that point at the wrong JMdict entry, merges same-meaning duplicates and fixes glosses', () => {
    const rows = fixRows([
      { jmdict_seq: '2216120', kana: 'これ', kanji: '', waller_definition: 'this' },
      { jmdict_seq: '2846738', kana: 'なん', kanji: '何', waller_definition: 'what' },
      { jmdict_seq: '1577100', kana: 'なに', kanji: '何', waller_definition: 'what' },
      { jmdict_seq: '1479890', kana: 'はんぶん', kanji: '半分', waller_definition: 'half minute' },
      { jmdict_seq: '1013190', kana: 'より', kanji: '', waller_definition: 'used for comparison.' },
    ])
    expect(rows.map(r => r.jmdict_seq)).toEqual(['1628530', '1577100', '1577100', '1479890', '1013190'])
    expect(rows.find(r => r.jmdict_seq === '1479890')!.waller_definition).toBe('half')
    expect(rows.find(r => r.jmdict_seq === '1013190')!.waller_definition).toBe('used for comparison')
  })

  it('gives kana-only homographs their kanji so prompts differ (いる / 要る)', () => {
    const be = { group: { seq: '1', kana: ['いる'], kanji: '', gloss: 'to be' }, word: jw([], ['いる']) }
    const need = { group: { seq: '2', kana: ['いる'], kanji: '', gloss: 'to need' }, word: jw([{ text: '要る', common: true, tags: [] }], ['いる']) }
    expect(vocabItems([be, need]).map(i => i.japanese)).toEqual(['いる', '要る'])
  })

  it('prefers an example from the sense that matches the gloss, written with N5 kanji only', () => {
    const ex = (id: string, ja: string) => ({ source: { type: 'tatoeba', value: id }, text: '', sentences: [{ lang: 'jpn', text: ja }, { lang: 'eng', text: id }] })
    const w = jw([], ['かける'], [
      { partOfSpeech: ['v1'], misc: [], gloss: [{ text: 'to hang' }], examples: [ex('1', '４掛ける２')] },
      { partOfSpeech: ['v1'], misc: [], gloss: [{ text: 'to call (on the phone)' }], examples: [ex('2', '母に電話を掛ける。'), ex('3', '友に電話をかける。')] },
    ])
    expect(pickExample(w, 'to call by phone', new Set('母電話友'))!.source).toBe('tatoeba:3')
    expect(pickExample(w, 'to call by phone', new Set('母電話'))!.source).toBe('tatoeba:2')
  })

  it('reads a kanji the way its first N5 word starting with it does (聞く → き, 子供 → こ)', () => {
    const k = (ch: string, on: string, kun: string[]) => ({ id: `kj-${ch}`, type: 'kanji', japanese: ch, reading: 'x', alt_readings: [], kanji_readings: { on: [on], kun } })
    const items = [
      { id: 'v-1', type: 'vocab', japanese: '聞く', reading: 'きく' }, k('聞', 'ブン', ['き.く', 'き.こえる']),
      { id: 'v-2', type: 'vocab', japanese: '子供', reading: 'こども' }, k('子', 'シ', ['こ', 'ね']),
      { id: 'v-3', type: 'vocab', japanese: '方', reading: 'かた' }, { id: 'v-4', type: 'vocab', japanese: '方', reading: 'ほう' }, k('方', 'ホウ', ['かた']),
      { id: 'v-5', type: 'vocab', japanese: '大学', reading: 'だいがく' }, k('学', 'ガク', ['まな.ぶ']),
      { id: 'v-6', type: 'vocab', japanese: '言葉', reading: 'ことば' }, { id: 'v-7', type: 'vocab', japanese: '言う', reading: 'いう' }, k('言', 'ゲン', ['い.う', 'こと']),
      { id: 'v-8', type: 'vocab', japanese: '生まれる', reading: 'うまれる' }, k('生', 'セイ', ['い.きる', 'う.まれる', 'うまれ']),
    ] as never[]
    const r = Object.fromEntries((primaryKanjiReadings(items) as { id: string; reading: string }[]).map(i => [i.id, i.reading]))
    expect([r['kj-聞'], r['kj-子'], r['kj-方'], r['kj-学'], r['kj-言'], r['kj-生']]).toEqual(['き', 'こ', 'かた', 'がく', 'い', 'う'])
  })
})
