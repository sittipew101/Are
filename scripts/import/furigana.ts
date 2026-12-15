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

export function sentenceRuby(tokens: Token[]): Ruby {
  return merge(tokens.flatMap(t => (t.reading && RUBY_CHAR.test(t.surface_form) ? align(t.surface_form, t.reading) : [[t.surface_form]] as Ruby)))
}

// Replace the segments covering text[start, end) with `insert`; null if an edge falls inside a ruby segment.
function splice(ruby: Ruby, start: number, end: number, insert: Ruby): Ruby | null {
  const before: Ruby = [], after: Ruby = []
  let pos = 0
  for (const seg of ruby) {
    const [t, r] = seg, s = pos, e = (pos += t.length)
    if (e <= start) before.push(seg)
    else if (s >= end) after.push(seg)
    else if (r) { if (s < start || e > end) return null }
    else { if (s < start) before.push([t.slice(0, start - s)]); if (e > end) after.push([t.slice(end - s)]) }
  }
  return merge([...before, ...insert, ...after])
}

// Known words (exact spelling, not inside a longer kanji run) take their own reading over kuromoji's,
// which splits numeral + counter (一人 → いち・にん). Conjugated forms don't match and stay with kuromoji.
// Later words win, so pass the taught word last.
export function applyWords(text: string, ruby: Ruby, words: { ja: string; ruby: Ruby }[]): Ruby {
  for (const w of words)
    for (let at = text.indexOf(w.ja); at >= 0; at = text.indexOf(w.ja, at + 1)) {
      const end = at + w.ja.length
      if (RUBY_CHAR.test(text[at - 1] ?? '') || RUBY_CHAR.test(text[end] ?? '')) continue
      ruby = splice(ruby, at, end, w.ruby) ?? ruby
    }
  return ruby
}

// Every word with kanji gets ruby; examples use kuromoji, then known multi-character words
// (homographs excluded: their reading depends on sense), then the taught word itself.
export function addRuby(items: ContentItem[], tokenize: (text: string) => Token[]): ContentItem[] {
  const own = new Map(items.filter(i => i.type === 'vocab' && RUBY_CHAR.test(i.japanese)).map(i => [i.id, { ja: i.japanese, ruby: align(i.japanese, i.reading) }]))
  const count = new Map<string, number>()
  for (const w of own.values()) count.set(w.ja, (count.get(w.ja) ?? 0) + 1)
  const known = [...own.values()].filter(w => w.ja.length >= 2 && count.get(w.ja) === 1).sort((a, b) => b.ja.length - a.ja.length)
  return items.map(i => {
    const word = RUBY_CHAR.test(i.japanese) ? align(i.japanese, i.reading) : undefined
    const words = [...known, ...(word ? [{ ja: i.japanese, ruby: word }] : [])]
    return {
      ...i,
      ...(word ? { ruby: word } : {}),
      ...(i.examples ? { examples: i.examples.map(e => ({ ...e, ruby: applyWords(e.ja, sentenceRuby(tokenize(e.ja)), words) })) } : {}),
    }
  })
}
