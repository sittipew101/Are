// Pure transforms: Waller N5 list + JMdict + KANJIDIC2 (+ Tatoeba examples) → ContentItems.
// I/O lives in build.ts; see docs/superpowers/plans/2026-12-15-phase2a-content.md for sources/licenses.
import { toHiragana, toRomaji } from 'wanakana'
import type { ContentItem, Example } from '../../src/domain/types.ts'

export type Row = { jmdict_seq: string; kana: string; kanji: string; waller_definition: string }
export type Group = { seq: string; kana: string[]; kanji: string; gloss: string }

type Sentence = { lang: string; text: string }
export type JmWord = {
  id: string
  kanji: { text: string; common: boolean; tags: string[] }[]
  kana: { text: string; common: boolean; tags: string[]; appliesToKanji: string[] }[]
  sense: { partOfSpeech: string[]; misc: string[]; examples?: { source: { type: string; value: string }; text: string; sentences: Sentence[] }[] }[]
}
export type KdChar = {
  literal: string
  misc: { jlptLevel?: number | null; frequency?: number | null; strokeCounts: number[] }
  readingMeaning: { groups: { readings: { type: string; value: string }[]; meanings: { lang: string; value: string }[] }[] } | null
}

export function parseCsv(text: string): Row[] {
  const [head, ...lines] = text.trim().split(/\r?\n/)
  const keys = head.split(',') as (keyof Row)[]
  return lines.map(line => {
    const cells = [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'))
    return Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? ''])) as Row
  })
}

export function groupRows(rows: Row[]): Group[] {
  const bySeq = new Map<string, Group>()
  for (const r of rows) {
    const g = bySeq.get(r.jmdict_seq)
    if (g) { if (!g.kana.includes(r.kana)) g.kana.push(r.kana) }
    else bySeq.set(r.jmdict_seq, { seq: r.jmdict_seq, kana: [r.kana], kanji: r.kanji, gloss: r.waller_definition })
  }
  return [...bySeq.values()]
}

const MAX_EXAMPLE = 25 // characters; short sentences only, for beginners

export function pickExample(w: JmWord): Example | undefined {
  const all = w.sense.flatMap(s => s.examples ?? []).map(e => ({
    ja: e.sentences.find(s => s.lang === 'jpn')?.text ?? '',
    en: e.sentences.find(s => s.lang === 'eng')?.text ?? '',
    source: `${e.source.type}:${e.source.value}`,
  })).filter(e => e.ja && e.en && e.ja.length <= MAX_EXAMPLE)
  return all.sort((a, b) => a.ja.length - b.ja.length)[0]
}

export const exampleCount = (w: JmWord) => w.sense.reduce((n, s) => n + (s.examples?.length ?? 0), 0)

// "Nine" → "nine", but "TV" / "Japan" stay (second letter upper, or known proper nouns are rare in N5).
const gloss = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^(Japan|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|English)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s)

export function vocabItem(g: Group, w: JmWord): ContentItem {
  const usuallyKana = w.sense[0]?.misc.includes('uk') ?? false
  const japanese = g.kanji && !usuallyKana ? g.kanji : g.kana[0]
  const katakanaWord = /^[ァ-ヺー]+$/.test(g.kana[0])
  const valid = w.kana.filter(k => !k.tags.some(t => ['sk', 'ik', 'ok', 'rk'].includes(t))
    && (katakanaWord || !/[ァ-ヺ]/.test(k.text))
    && (!g.kanji || k.appliesToKanji.includes('*') || k.appliesToKanji.includes(g.kanji))).map(k => k.text)
  const alt = [...new Set([...g.kana.slice(1), ...valid])].filter(k => k !== g.kana[0])
  const example = pickExample(w)
  return {
    id: `v-${g.seq}`, type: 'vocab', world: 2, japanese, reading: g.kana[0], romaji: toRomaji(g.kana[0]),
    meaning_en: gloss(g.gloss),
    tags: ['vocab', ...(w.sense[0]?.partOfSpeech.slice(0, 2) ?? []), ...(usuallyKana && g.kanji ? ['usually-kana'] : [])],
    jlpt_level: 5,
    ...(alt.length ? { alt_readings: alt } : {}),
    ...(example ? { examples: [example] } : {}),
  }
}

export function kanjiItem(c: KdChar): ContentItem {
  const groups = c.readingMeaning?.groups ?? []
  const readings = groups.flatMap(g => g.readings)
  const on = readings.filter(r => r.type === 'ja_on').map(r => r.value)
  const kun = [...new Set(readings.filter(r => r.type === 'ja_kun').map(r => r.value.replace(/-/g, '')))]
  const kunStems = [...new Set(kun.map(k => k.split('.')[0]))]
  const typed = [...new Set([...kunStems, ...on.map(o => toHiragana(o))])]
  const meanings = groups.flatMap(g => g.meanings).filter(m => m.lang === 'en').map(m => m.value)
  return {
    id: `kj-${c.literal}`, type: 'kanji', world: 2, japanese: c.literal,
    reading: typed[0], romaji: toRomaji(typed[0]),
    meaning_en: meanings.slice(0, 3).join(', '),
    tags: ['kanji', `strokes-${c.misc.strokeCounts[0]}`],
    jlpt_level: 5,
    kanji_readings: { on, kun },
    alt_readings: typed.slice(1),
  }
}

type Ranked<T> = { item: ContentItem } & T

const bucketOf = (pos = '') => (/^(n|pn|num|ctr)/.test(pos) ? 'noun' : pos.startsWith('v') ? 'verb' : pos.startsWith('adj') ? 'adj' : 'other')
const PATTERN = ['noun', 'noun', 'verb', 'adj', 'other']

// Words interleaved by part of speech (PATTERN), each bucket by example count (a frequency proxy:
// sorting by count alone front-loads polysemous verbs like かける/取る). Each kanji right after the
// first word containing it; kanji no word uses at the end by KANJIDIC frequency (lower = more common).
export function syllabusOrder(words: Ranked<{ examples: number }>[], kanji: Ranked<{ frequency: number }>[]): ContentItem[] {
  const byChar = new Map(kanji.map(k => [k.item.japanese, k.item]))
  const placed = new Set<string>()
  const out: ContentItem[] = []
  const buckets = new Map(PATTERN.map(b => [b, [] as ContentItem[]]))
  for (const w of [...words].sort((a, b) => b.examples - a.examples)) buckets.get(bucketOf(w.item.tags[1]))!.push(w.item)
  const interleaved: ContentItem[] = []
  for (let i = 0; interleaved.length < words.length; i++) {
    const next = buckets.get(PATTERN[i % PATTERN.length])!.shift()
    if (next) interleaved.push(next)
  }
  for (const item of interleaved) {
    out.push(item)
    for (const ch of item.japanese) {
      const k = byChar.get(ch)
      if (k && !placed.has(ch)) { placed.add(ch); out.push(k) }
    }
  }
  for (const k of [...kanji].sort((a, b) => a.frequency - b.frequency)) if (!placed.has(k.item.japanese)) out.push(k.item)
  return out
}

export function applyDrafts(items: ContentItem[], drafts: Record<string, string>) {
  const missing = items.filter(i => !drafts[i.id]).map(i => i.id)
  return { items: items.map(i => (drafts[i.id] ? { ...i, meaning_th: drafts[i.id], th_unverified: true } : i)), missing }
}

// A kanji's main reading: how the N5 word written with just that kanji is read (本 → ほん),
// otherwise its first on reading (more useful in compounds than a kun stem).
export function primaryKanjiReadings(items: ContentItem[]): ContentItem[] {
  const solo = new Map(items.filter(i => i.type === 'vocab').map(i => [i.japanese, i.reading]))
  return items.map(i => {
    if (i.type !== 'kanji') return i
    const all = [i.reading, ...(i.alt_readings ?? [])]
    const primary = solo.get(i.japanese) ?? (i.kanji_readings?.on[0] ? toHiragana(i.kanji_readings.on[0]) : i.reading)
    return { ...i, reading: primary, romaji: toRomaji(primary), alt_readings: all.filter(r => r !== primary) }
  })
}
