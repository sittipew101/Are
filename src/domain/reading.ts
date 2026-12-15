import { State, type Card } from 'ts-fsrs'
import { isKatakana, toHiragana, toKatakana, toRomaji } from 'wanakana'
import type { ContentItem } from './types'

const KANJI = /[\p{Script=Han}々]/u
const VOWEL: Record<string, string> = { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' }

// ー → the vowel it lengthens (こーひー → こおひい), so ko-hi- and koohii both match コーヒー.
const expandChoon = (kana: string) =>
  [...kana].reduce((out, c) => out + (c === 'ー' && out ? VOWEL[toRomaji(out.at(-1)!).slice(-1)] ?? c : c), '')

// Expand before and after: wanakana turns コー into こう, and typed "-" into ー.
const norm = (s: string) => expandChoon(toHiragana(expandChoon(s)))

// Production practice (PEDAGOGY §5): only kanji / words with kanji, and only once recognised (Review state).
export const canType = (item: ContentItem, card: Pick<Card, 'state'> | undefined) =>
  (item.type === 'kanji' || (item.type === 'vocab' && KANJI.test(item.japanese))) && card?.state === State.Review

// Typed romaji or IME kana vs every valid reading. Long vowels and っ must be typed as written (toui ≠ とおい).
// n before a vowel or y is ambiguous in romaji: n' and nn are right; a single n is accepted with a hint.
export function checkReading(input: string, item: ContentItem): { ok: boolean; hint?: 'n' } {
  const typed = input.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, '') // NFKC: full-width romaji
  if (!typed) return { ok: false }
  const valid = new Set([item.reading, ...(item.alt_readings ?? [])].map(norm))
  // nn = ん anywhere (IME habit): honn, sennsei, kinnyoubi.
  if ([typed, typed.replace(/nn(?=[aiueoy])/g, "n'"), typed.replace(/nn/g, "n'")].some(t => valid.has(norm(t)))) return { ok: true }
  if (valid.has(norm(typed.replace(/n(?=[aiueoy])/g, "n'")))) return { ok: true, hint: 'n' }
  return { ok: false }
}

// Live kana while typing; a trailing n stays editable (IME mode). Katakana words show katakana.
export const previewKana = (input: string, item: ContentItem) =>
  isKatakana(item.reading.replace(/ー/g, 'ア')) ? toKatakana(input, { IMEMode: true }) : toHiragana(input, { IMEMode: true })
