import type { Difficulty } from './planner'
import { shuffle } from './match'

// check = untimed second retrieval of the session's new items (criterion of 2 correct, PEDAGOGY §2).
export interface Round { game: 'flashcard' | 'match' | 'speed' | 'type' | 'listen'; itemIds: string[]; learn?: boolean; check?: boolean }

const chunk = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))

// First item of each spelling, and the rest: a match board must not show two tiles that look the same (word 前 / kanji 前).
function distinct(ids: string[], spellingOf: (id: string) => string): [string[], string[]] {
  const seen = new Set<string>(), keep: string[] = [], rest: string[] = []
  for (const id of ids) (seen.has(spellingOf(id)) ? rest : keep).push(id), seen.add(spellingOf(id))
  return [keep, rest]
}

export function buildRounds(
  q: { reviews: string[]; mistakes: string[]; newItems: string[]; typeable?: string[] }, difficulty: Difficulty, spellingOf: (id: string) => string = id => id,
  canListen = false, // a ja-JP voice exists: every fourth review chunk is a listening round
): Round[] {
  const reviewRounds: Round[] = []
  // Every third typeable review is typed (production, PEDAGOGY §5); typing is slow, so not all of them.
  const typeable = new Set(difficulty === 'easy' ? [] : q.typeable)
  const typed = q.reviews.filter(id => typeable.has(id)).filter((_, k) => k % 3 === 0)
  const review = [...q.reviews.filter(id => !typed.includes(id)), ...q.mistakes]
  if (difficulty === 'easy') chunk(review, 10).forEach(itemIds => reviewRounds.push({ game: 'flashcard', itemIds }))
  else
    chunk(review, 6).forEach((itemIds, i) => {
      const game = i % 4 === 3 && canListen ? 'listen' : i % 2 ? 'speed' : 'match'
      const [keep, rest] = game === 'match' ? distinct(itemIds, spellingOf) : [itemIds, []]
      if (keep.length >= 3) reviewRounds.push({ game, itemIds: keep }); else rest.unshift(...keep)
      if (rest.length) reviewRounds.push({ game: 'flashcard', itemIds: rest })
    })
  chunk(typed, 5).forEach(itemIds => reviewRounds.push({ game: 'type', itemIds }))
  const newRounds: Round[] = []
  for (const itemIds of chunk(q.newItems, 5)) {
    newRounds.push({ game: 'flashcard', itemIds, learn: true })
    const [keep] = distinct(itemIds, spellingOf)
    if (keep.length >= 3) newRounds.push({ game: 'match', itemIds: keep })
  }
  // New items sit between the two halves of the reviews, so other items separate their match from the check round.
  const half = Math.floor(reviewRounds.length / 2)
  const rounds = [...reviewRounds.slice(0, half), ...newRounds, ...reviewRounds.slice(half)]
  if (q.newItems.length) rounds.push({ game: 'speed', itemIds: q.newItems, check: true })
  return rounds
}

// Up to 4 unique options including the answer.
export function makeChoices(answer: string, pool: string[], rand: () => number): string[] {
  const others = [...new Set(pool)].filter(x => x !== answer)
  const picked: string[] = []
  while (picked.length < 3 && others.length) picked.push(others.splice(Math.floor(rand() * others.length), 1)[0])
  return shuffle([answer, ...picked], rand)
}
