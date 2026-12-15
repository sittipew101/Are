import type { ContentItem } from './types'

// Your own meaning fixes (A4), by item id.
export type Fixes = ReadonlyMap<string, string>
const NONE: Fixes = new Map()

// What a choice/match game expects as the answer: romaji for kana, the meaning for words and kanji.
export const answerOf = (i: ContentItem, fixes: Fixes = NONE) =>
  i.type === 'kana' ? i.romaji : fixes.get(i.id) ?? i.meaning_th ?? i.meaning_en

const key = (i: ContentItem) => `${i.type}:${i.japanese}`

// Items of one type written alike (一日 いちにち / ついたち): their prompt must show the reading.
export function homographsOf(items: ContentItem[]): Set<string> {
  const seen = new Set<string>(), dup = new Set<string>()
  for (const i of items) (seen.has(key(i)) ? dup : seen).add(key(i))
  return dup
}

export const isHomograph = (i: ContentItem, h: Set<string>) => h.has(key(i))
export const promptOf = (i: ContentItem, h: Set<string>) => (isHomograph(i, h) ? `${i.japanese}（${i.reading}）` : i.japanese)

// Distractors come from the same item type (kana romaji, word meanings, kanji meanings).
export const poolFor = (items: ContentItem[], i: ContentItem, fixes: Fixes = NONE) =>
  items.filter(x => x.type === i.type).map(x => answerOf(x, fixes))
