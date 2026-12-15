import type { Grade } from 'ts-fsrs'
import type { ContentItem, Game } from '../domain/types'

// explicitRating: only flashcards set it. Others are graded implicitly by the session.
export interface Answer { itemId: string; game: Game; correct: boolean; ms: number; explicitRating?: Grade }

// How an item is asked and answered (see domain/prompt.ts): romaji for kana, meanings for words/kanji.
export interface ItemView {
  answer: (i: ContentItem) => string
  prompt: (i: ContentItem) => string // text tile (match pairs); homographs carry their reading
  pool: (i: ContentItem) => string[] // distractor answers of the same item type
  showReading: (i: ContentItem) => boolean // furigana even when the setting is off (homographs)
}

// onAnswer resolves false when the answer could not be saved: the game must not advance.
export interface GameProps { items: ContentItem[]; view: ItemView; onAnswer: (a: Answer) => Promise<boolean>; onDone: () => void }
