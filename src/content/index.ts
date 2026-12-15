import kana from '../../content/kana.json'
import mnemonics from '../../content/kana-mnemonics.json'
import type { ContentItem } from '../domain/types'
import { homographsOf } from '../domain/prompt'

// Every content/vocab*.json (vocab.json = N5, vocab-n4.json = N4, …): a new level is a new file, no code change.
const vocabFiles = import.meta.glob<ContentItem[]>('../../content/vocab*.json', { eager: true, import: 'default' })

// Syllabus order = array order within a level: kana (world 1), then words + kanji (world 2), easiest level first.
export const kanaItems = kana as ContentItem[]
export const allItems = [...kanaItems, ...Object.values(vocabFiles).flat().sort((a, b) => b.jlpt_level - a.jlpt_level)]
export const levels = [...new Set(allItems.map(i => i.jlpt_level))].sort((a, b) => b - a) // [5] today, [5, 4] with N4
export const itemById = new Map(allItems.map(i => [i.id, i]))
export const homographs = homographsOf(allItems)
export const kanaMnemonics: Record<string, string> = mnemonics
