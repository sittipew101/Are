// Build-time furigana: align a reading to the kanji runs of a word, and turn kuromoji tokens into ruby segments.
import { toHiragana } from 'wanakana'
import type { ContentItem, Ruby } from '../../src/domain/types.ts'

export type Token = { surface_form: string; reading?: string }

const RUBY_CHAR = /[\p{Script=Han}々〆ヶ]/u
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// 食べる + たべる → [['食','た'],['べる']]. Kana in the word must match the reading literally;
// if it can't be matched, the whole word gets one ruby (never a wrong split).
export function align(surface: string, reading: string): Ruby {
  const runs = surface.match(/[\p{Script=Han}々〆ヶ]+|[^\p{Script=Han}々〆ヶ]+/gu) ?? []
  if (!runs.some(r => RUBY_CHAR.test(r))) return [[surface]]
  const pattern = runs.map(r => (RUBY_CHAR.test(r) ? '(.+?)' : `(${escape(toHiragana(r))})`)).join('')
  const m = toHiragana(reading).match(new RegExp(`^${pattern}$`, 'u'))
  if (!m) return [[surface, toHiragana(reading)]]
  return runs.map((r, i) => (RUBY_CHAR.test(r) ? [r, m[i + 1]] : [r]))
}

// Merge neighbouring plain segments: [['に'],['います']] → [['にいます']].
export function merge(ruby: Ruby): Ruby {
  const out: Ruby = []
  for (const seg of ruby) {
    const last = out.at(-1)
    if (last && last.length === 1 && seg.length === 1) last[0] += seg[0]
    else out.push([...seg] as Ruby[number])
  }
  return out
}

// word: the taught item's own runs; a sentence run with exactly the same text takes the item's reading.
export function sentenceRuby(tokens: Token[], word: Ruby = []): Ruby {
  const own = new Map(word.filter(s => s[1]).map(s => [s[0], s[1]!]))
  const segs = tokens.flatMap(t => (t.reading && RUBY_CHAR.test(t.surface_form) ? align(t.surface_form, t.reading) : [[t.surface_form]] as Ruby))
  return merge(segs.map(s => (s[1] && own.has(s[0]) ? [s[0], own.get(s[0])!] : s)))
}

export function addRuby(items: ContentItem[], tokenize: (text: string) => Token[]): ContentItem[] {
  return items.map(i => {
    const word = RUBY_CHAR.test(i.japanese) ? align(i.japanese, i.reading) : undefined
    return {
      ...i,
      ...(word ? { ruby: word } : {}),
      ...(i.examples ? { examples: i.examples.map(e => ({ ...e, ruby: sentenceRuby(tokenize(e.ja), word) })) } : {}),
    }
  })
}
