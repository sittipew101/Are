import kana from '../../content/kana.json'
import vocab from '../../content/vocab.json'
import mnemonics from '../../content/kana-mnemonics.json'
import type { ContentItem } from '../domain/types'
import { homographsOf } from '../domain/prompt'

// Syllabus order = array order: kana (world 1), then words + kanji (world 2). Later phases append here.
export const kanaItems = kana as ContentItem[]
export const allItems = [...kanaItems, ...(vocab as ContentItem[])]
export const itemById = new Map(allItems.map(i => [i.id, i]))
export const homographs = homographsOf(allItems)
export const kanaMnemonics: Record<string, string> = mnemonics
