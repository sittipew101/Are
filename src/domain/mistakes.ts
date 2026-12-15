import type { Mistake } from './types'

type Entry = Omit<Mistake, 'itemId'>

// Returns the new entry, or null when the item is (or stays) out of the bank.
export function applyMistake(prev: Entry | undefined, correct: boolean, now: Date, tags: string[], clearN: number): Entry | null {
  if (!correct) return { wrongCount: (prev?.wrongCount ?? 0) + 1, correctSinceWrong: 0, tags, lastWrongAt: now }
  if (!prev) return null
  const correctSinceWrong = prev.correctSinceWrong + 1
  return correctSinceWrong >= clearN ? null : { ...prev, correctSinceWrong }
}
