import { Rating, type Grade } from 'ts-fsrs'

export const FAST_MS = 3000
export const TYPE_FAST_MS = 8000 // typing a reading takes longer than tapping a choice

// Implicit grades (non-flashcard games) never give Easy.
export const implicitRating = (correct: boolean, ms: number, fastMs = FAST_MS): Grade =>
  !correct ? Rating.Again : ms < fastMs ? Rating.Good : Rating.Hard
