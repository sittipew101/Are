import { describe, expect, it } from 'vitest'
import { addRuby, align, applyWords, sentenceRuby, type Token } from './furigana.ts'

describe('align', () => {
  it('puts the reading only over the kanji, not the okurigana', () => {
    expect(align('食べる', 'たべる')).toEqual([['食', 'た'], ['べる']])
  })
  it('handles several kanji runs', () => {
    expect(align('取り出す', 'とりだす')).toEqual([['取', 'と'], ['り'], ['出', 'だ'], ['す']])
  })
  it('keeps a compound as one run', () => {
    expect(align('今日', 'きょう')).toEqual([['今日', 'きょう']])
  })
  it('matches katakana in the word against a hiragana reading', () => {
    expect(align('お茶', 'おちゃ')).toEqual([['お'], ['茶', 'ちゃ']])
    expect(align('ボタン', 'ぼたん')).toEqual([['ボタン']])
  })
  it('treats 々 like kanji', () => {
    expect(align('時々', 'ときどき')).toEqual([['時々', 'ときどき']])
  })
  it('never puts furigana over digits (kuromoji reads １０ as いち・ぜろ)', () => {
    expect(sentenceRuby([tok('１', 'イチ'), tok('０', 'ゼロ'), tok('円', 'エン')])).toEqual([['１０'], ['円', 'えん']])
  })
  it('falls back to one ruby over the whole word when the reading does not fit', () => {
    expect(align('食べる', 'のむ')).toEqual([['食べる', 'のむ']])
  })
  it('gives kana-only text no ruby', () => {
    expect(align('これ', 'これ')).toEqual([['これ']])
  })
})

const tok = (surface_form: string, reading?: string): Token => ({ surface_form, reading })

describe('sentenceRuby', () => {
  it('aligns each token and merges plain text', () => {
    expect(sentenceRuby([tok('母', 'ハハ'), tok('に', 'ニ'), tok('会い', 'アイ'), tok('ます', 'マス'), tok('。', '。')]))
      .toEqual([['母', 'はは'], ['に'], ['会', 'あ'], ['います。']])
  })
  it('leaves unknown words without a reading', () => {
    expect(sentenceRuby([tok('鯖', undefined)])).toEqual([['鯖']])
  })
})

describe('addRuby', () => {
  it('adds word ruby (kanji only) and example ruby using the tokenizer', () => {
    const items = [
      { id: 'v-1', type: 'vocab', japanese: '今日', reading: 'きょう', examples: [{ ja: '今日は', en: 'today', source: 'tatoeba:1' }] },
      { id: 'v-2', type: 'vocab', japanese: 'これ', reading: 'これ' },
    ] as never[]
    const tokenize = (s: string) => (s === '今日は' ? [tok('今日', 'コンニチ'), tok('は', 'ハ')] : [])
    const [today, kore] = addRuby(items, tokenize) as { ruby?: unknown; examples?: { ruby: unknown }[] }[]
    expect(today.ruby).toEqual([['今日', 'きょう']])
    expect(today.examples![0].ruby).toEqual([['今日', 'きょう'], ['は']])
    expect(kore.ruby).toBeUndefined()
  })
})

describe('applyWords (known words win over kuromoji)', () => {
  const W = (ja: string, ruby: [string, string?][]) => ({ ja, ruby })
  it('rejoins a word kuromoji split into numeral + counter (一人 is ひとり, not いち・にん)', () => {
    expect(applyWords('一人で行く', [['一', 'いち'], ['人', 'にん'], ['で'], ['行', 'い'], ['く']], [W('一人', [['一人', 'ひとり']])]))
      .toEqual([['一人', 'ひとり'], ['で'], ['行', 'い'], ['く']])
  })
  it('only matches whole words: not inside a longer kanji run (人 in 三人)', () => {
    expect(applyWords('三人です', [['三', 'さん'], ['人', 'にん'], ['です']], [W('人', [['人', 'ひと']])]))
      .toEqual([['三', 'さん'], ['人', 'にん'], ['です']])
  })
  it('leaves conjugated forms to kuromoji (来ます is きます, never くます)', () => {
    expect(applyWords('来ます', [['来', 'き'], ['ます']], [W('来る', [['来', 'く'], ['る']])])).toEqual([['来', 'き'], ['ます']])
  })
  it('skips a match whose edge falls inside a ruby segment', () => {
    expect(applyWords('今日は', [['今日は', 'こんにちは']], [W('今日', [['今日', 'きょう']])])).toEqual([['今日は', 'こんにちは']])
  })
  it('applies words in order, so a later (taught) word wins', () => {
    expect(applyWords('一日', [['一', 'いち'], ['日', 'にち']], [W('一日', [['一日', 'いちにち']]), W('一日', [['一日', 'ついたち']])]))
      .toEqual([['一日', 'ついたち']])
  })
})
