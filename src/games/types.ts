import type { Grade } from 'ts-fsrs'
import type { ContentItem, Game } from '../domain/types'

// explicitRating: only flashcards set it. Others are graded implicitly by the session.
export interface Answer { itemId: string; game: Game; correct: boolean; ms: number; explicitRating?: Grade }
// onAnswer resolves false when the answer could not be saved: the game must not advance.
export interface GameProps { items: ContentItem[]; onAnswer: (a: Answer) => Promise<boolean>; onDone: () => void }
