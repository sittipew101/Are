import type { Card } from 'ts-fsrs'

export type ItemType = 'kana' | 'vocab' | 'kanji' | 'grammar' | 'passage' | 'dialogue'

// Furigana segments: [text] or [kanji run, its reading]. Generated at build time (scripts/import/furigana.ts).
export type Ruby = [text: string, reading?: string][]

export interface Example { ja: string; ruby?: Ruby; en: string; th?: string; source: string } // source e.g. 'tatoeba:222'

export interface ContentItem {
  id: string
  type: ItemType
  world: number
  japanese: string
  reading: string
  romaji: string
  meaning_en: string
  meaning_th?: string
  th_unverified?: boolean
  tags: string[]
  jlpt_level: number // 5 = N5, 4 = N4 …: a new level is new content data
  examples?: Example[]
  ruby?: Ruby // per-kanji furigana for japanese
  alt_readings?: string[] // other accepted readings (type-the-reading)
  kanji_readings?: { on: string[]; kun: string[] } // kanji only; kun keeps okurigana after '.'
  audio?: string
}

export type UserCard = Card & { itemId: string; introducedAt: Date }

export interface Mistake {
  itemId: string
  wrongCount: number
  correctSinceWrong: number
  tags: string[]
  lastWrongAt: Date
}

// learn = first exposure ('got it'); placement = onboarding test. Neither counts as a scored answer.
export type Game = 'learn' | 'flashcard' | 'match' | 'speed' | 'type' | 'listen' | 'placement'

export interface AnswerLog {
  id?: number
  itemId: string
  world: number
  correct: boolean
  rating: number | null // null = not graded into FSRS
  ms: number
  game: Game
  at: Date
  day: string
}
