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
  sense: { partOfSpeech: string[]; misc: string[]; gloss?: { text: string }[]; examples?: { source: { type: string; value: string }; text: string; sentences: Sentence[] }[] }[]
}
export type KdChar = {
  literal: string
  misc: { jlptLevel?: number | null; frequency?: number | null; strokeCounts: number[] }
  readingMeaning: { groups: { readings: { type: string; value: string }[]; meanings: { lang: string; value: string }[] }[] } | null
}

// shortcut: the CSV has no quoted newlines; use a real CSV parser if that changes.
export function parseCsv(text: string): Row[] {
  const [head, ...lines] = text.trim().split(/\r?\n/)
  const keys = head.split(',') as (keyof Row)[]
  return lines.map(line => {
    const cells = [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m => m[1].replace(/^"|"$/g, '').replace(/""/g, '"'))
    return Object.fromEntries(keys.map((k, i) => [k, cells[i] ?? ''])) as Row
  })
}

// Corrections to the upstream list, checked against JMdict by hand (phase 2a review).
const SEQ_FIX: Record<string, string> = {
  '2216120': '1628530', // これ: list points at the interjection "hey!", not the pronoun
  '2216210': '1006970', // それ: "look!" → pronoun
  '2847612': '1000580', // あれ: "huh?" → pronoun
  '1000430': '1000420', // あの: "um" → pre-noun "that"
  '2846738': '1577100', // 何 なん → one card with なに
  '2842390': '1311110', // 私 わたくし → one card with わたし
}
const GLOSS_FIX: Record<string, string> = { '1479890': 'half', '1576260': 'one day, all day' }
// Main reading where the list's first reading is not what learners say first (四, 七, 何, 私, 毎月, 毎年).
const READING_FIRST: Record<string, string> = {
  '1579470': 'よん', '1319210': 'なな', '1577100': 'なに', '1311110': 'わたし', '1584350': 'まいつき', '1584360': 'まいとし',
}

export function fixRows(rows: Row[]): Row[] {
  return rows.map(r => {
    const seq = SEQ_FIX[r.jmdict_seq] ?? r.jmdict_seq
    return { ...r, jmdict_seq: seq, waller_definition: (GLOSS_FIX[seq] ?? r.waller_definition).replace(/\.$/, '') }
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
const STOP = new Set(['the', 'and', 'for', 'something', 'someone', 'used', 'with'])

// Shortest short sentence, preferring (1) the sense whose glosses share a word with the list gloss,
// (2) sentences whose kanji are all N5 kanji, so a beginner can read them.
export function pickExample(w: JmWord, listGloss = '', n5Kanji = new Set<string>()): Example | undefined {
  const keys = listGloss.toLowerCase().split(/[^a-z]+/).filter(k => k.length >= 3 && !STOP.has(k) && k !== 'to')
  const all = w.sense.flatMap(s => {
    const fits = keys.some(k => (s.gloss ?? []).some(g => g.text.toLowerCase().includes(k)))
    return (s.examples ?? []).map(e => ({
      ja: e.sentences.find(x => x.lang === 'jpn')?.text ?? '',
      en: e.sentences.find(x => x.lang === 'eng')?.text ?? '',
      source: `${e.source.type}:${e.source.value}`,
      fits,
    }))
  }).filter(e => e.ja && e.en && e.ja.length <= MAX_EXAMPLE)
  const readable = (ja: string) => [...ja].every(c => !/\p{Script=Han}/u.test(c) || n5Kanji.has(c))
  const rank = (e: (typeof all)[number]) => (e.fits ? 0 : 2) + (readable(e.ja) ? 0 : 1)
  const best = all.sort((a, b) => rank(a) - rank(b) || a.ja.length - b.ja.length)[0]
  return best && { ja: best.ja, en: best.en, source: best.source }
}

export const exampleCount = (w: JmWord) => w.sense.reduce((n, s) => n + (s.examples?.length ?? 0), 0)

// "Nine" → "nine", but "TV" / "Japan" stay (second letter upper, or known proper nouns are rare in N5).
const gloss = (s: string) => (/^[A-Z][a-z]/.test(s) && !/^(Japan|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|English)/.test(s) ? s[0].toLowerCase() + s.slice(1) : s)
const BAD_KANJI = ['sK', 'rK', 'iK', 'oK']
const BAD_KANA = ['sk', 'ik', 'ok', 'rk']

// preferKanji: show the kanji even for a kana-only list entry (to tell homographs like いる/要る apart).
export function vocabItem(g: Group, w: JmWord, n5Kanji = new Set<string>(), preferKanji = false): ContentItem {
  const usuallyKana = w.sense[0]?.misc.includes('uk') ?? false
  const forms = w.kanji.filter(k => !k.tags.some(t => BAD_KANJI.includes(t)) && !/[0-9０-９]/.test(k.text))
  const standard = (forms.find(k => k.common) ?? forms[0])?.text
  // The list's spelling unless JMdict marks it search-only/rare/old or it is not a common one (明い → 明るい, 終る → 終わる).
  const listOk = forms.some(k => k.text === g.kanji && k.common)
  const kanji = preferKanji ? standard ?? '' : g.kanji && (listOk ? g.kanji : standard ?? g.kanji)
  const japanese = kanji && (!usuallyKana || preferKanji) ? kanji : g.kana[0]
  const katakanaWord = /^[ァ-ヺー]+$/.test(g.kana[0])
  const valid = w.kana.filter(k => !k.tags.some(t => BAD_KANA.includes(t))
    && (katakanaWord ? /^[ァ-ヺー]+$/.test(k.text) : !/[ァ-ヺ]/.test(k.text))
    && (!kanji || k.appliesToKanji.includes('*') || k.appliesToKanji.includes(kanji))).map(k => k.text)
  const reading = READING_FIRST[g.seq] ?? g.kana[0]
  const alt = [...new Set([...g.kana, ...valid])].filter(k => k !== reading)
  const example = pickExample(w, g.gloss, n5Kanji)
  return {
    id: `v-${g.seq}`, type: 'vocab', world: 2, japanese, reading, romaji: toRomaji(reading),
    meaning_en: gloss(g.gloss),
    tags: ['vocab', ...(w.sense[0]?.partOfSpeech.slice(0, 2) ?? []), ...(usuallyKana && kanji && japanese !== kanji ? ['usually-kana'] : [])],
    jlpt_level: 5,
    ...(alt.length ? { alt_readings: alt } : {}),
    ...(example ? { examples: [example] } : {}),
  }
}

// Builds every word; kana-only words written the same as another get their kanji, so prompts differ.
export function vocabItems(entries: { group: Group; word: JmWord }[], n5Kanji = new Set<string>()): ContentItem[] {
  const items = entries.map(e => vocabItem(e.group, e.word, n5Kanji))
  const count = new Map<string, number>()
  for (const i of items) count.set(i.japanese, (count.get(i.japanese) ?? 0) + 1)
  return items.map((i, n) => (count.get(i.japanese)! > 1 && !/\p{Script=Han}/u.test(i.japanese)
    ? vocabItem(entries[n].group, entries[n].word, n5Kanji, true) : i))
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

// A kanji's main reading: how the N5 word written with just that kanji is read (本 → ほん); else the kun
// stem of an N5 word that is the kanji + okurigana (聞く → き); else a kun reading a compound word
// starts with (子供 → こ); else its first on reading.
export function primaryKanjiReadings(items: ContentItem[]): ContentItem[] {
  const words = items.filter(i => i.type === 'vocab')
  const solo = new Map<string, string>()
  for (const w of words) if (!solo.has(w.japanese)) solo.set(w.japanese, w.reading)
  return items.map(i => {
    if (i.type !== 'kanji') return i
    const kun = i.kanji_readings?.kun ?? []
    const starting = words.filter(w => w.japanese.length > 1 && w.japanese[0] === i.japanese)
    const okurigana = () => {
      for (const w of starting) {
        const rest = toHiragana(w.japanese.slice(1))
        if (!/^[ぁ-ゖ]+$/.test(rest)) continue
        const hit = kun.find(k => k.includes('.') && k.split('.')[1] === rest && k.replace('.', '') === w.reading)
        if (hit) return hit.split('.')[0]
      }
    }
    const compound = () => {
      for (const w of starting.filter(w => /\p{Script=Han}/u.test(w.japanese[1]))) {
        const hit = kun.filter(k => !k.includes('.') && w.reading.startsWith(k)).sort((a, b) => b.length - a.length)[0]
        if (hit) return hit
      }
    }
    const kunFromWord = () => okurigana() ?? compound()
    const all = [i.reading, ...(i.alt_readings ?? [])]
    const primary = solo.get(i.japanese) ?? kunFromWord() ?? (i.kanji_readings?.on[0] ? toHiragana(i.kanji_readings.on[0]) : i.reading)
    return { ...i, reading: primary, romaji: toRomaji(primary), alt_readings: [...new Set(all)].filter(r => r !== primary) }
  })
}
