import type { Difficulty } from './planner'
import { shuffle } from './match'

export interface Round { game: 'flashcard' | 'match' | 'speed'; itemIds: string[]; learn?: boolean }

const chunk = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))

export function buildRounds(q: { reviews: string[]; mistakes: string[]; newItems: string[] }, difficulty: Difficulty): Round[] {
  const rounds: Round[] = []
  const review = [...q.reviews, ...q.mistakes]
  if (difficulty === 'easy') chunk(review, 10).forEach(itemIds => rounds.push({ game: 'flashcard', itemIds }))
  else
    chunk(review, 6).forEach((itemIds, i) =>
      rounds.push({ game: itemIds.length < 3 ? 'flashcard' : i % 2 ? 'speed' : 'match', itemIds }))
  for (const itemIds of chunk(q.newItems, 5)) {
    rounds.push({ game: 'flashcard', itemIds, learn: true })
    if (itemIds.length >= 3) rounds.push({ game: 'match', itemIds })
  }
  return rounds
}

// Up to 4 unique options including the answer.
export function makeChoices(answer: string, pool: string[], rand: () => number): string[] {
  const others = [...new Set(pool)].filter(x => x !== answer)
  const picked: string[] = []
  while (picked.length < 3 && others.length) picked.push(others.splice(Math.floor(rand() * others.length), 1)[0])
  return shuffle([answer, ...picked], rand)
}

// Only the first graded answer per item per session updates FSRS.
export function firstGrade(seen: Set<string>, itemId: string): boolean {
  if (seen.has(itemId)) return false
  seen.add(itemId)
  return true
}
