import type { Grade } from 'ts-fsrs'
import type { ContentItem, Game } from '../domain/types'

// explicitRating: only flashcards set it. Others are graded implicitly by the session.
export interface Answer { itemId: string; game: Game; correct: boolean; ms: number; explicitRating?: Grade }
export interface GameProps { items: ContentItem[]; onAnswer: (a: Answer) => void; onDone: () => void }
