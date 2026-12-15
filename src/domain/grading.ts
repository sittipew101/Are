import { Rating, type Grade } from 'ts-fsrs'

export const FAST_MS = 3000

// Implicit grades (non-flashcard games) never give Easy.
export const implicitRating = (correct: boolean, ms: number): Grade =>
  !correct ? Rating.Again : ms < FAST_MS ? Rating.Good : Rating.Hard
