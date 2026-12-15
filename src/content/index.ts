import kana from '../../content/kana.json'
import type { ContentItem } from '../domain/types'

// Syllabus order = array order. Later phases append vocab/kanji/… here.
export const allItems = kana as ContentItem[]
export const itemById = new Map(allItems.map(i => [i.id, i]))
