import { toHiragana } from 'wanakana'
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

// Listen-and-choose: hear the item, pick the kana (kana items) or the meaning (words, kanji).
export const listenAnswer = (i: ContentItem, fixes: Fixes = NONE) => (i.type === 'kana' ? i.japanese : answerOf(i, fixes))

// How it sounds: ぢ/じ, づ/ず and を/お are pronounced alike.
const sound = (i: ContentItem) => toHiragana(i.reading).replace(/ぢ/g, 'じ').replace(/づ/g, 'ず').replace(/を/g, 'お')
const script = (i: ContentItem) => i.tags.find(t => t === 'hiragana' || t === 'katakana')

// Distractors that can't sound the same as the item (no homophones), same type and, for kana, same script.
export const listenPool = (items: ContentItem[], i: ContentItem, fixes: Fixes = NONE) =>
  items.filter(x => x.type === i.type && script(x) === script(i) && sound(x) !== sound(i)).map(x => listenAnswer(x, fixes))
