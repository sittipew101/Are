import { describe, it, expect } from 'vitest'
import { Rating, State } from 'ts-fsrs'
import { newCard, grade, isMastered } from './srs'
import { implicitRating } from './grading'
import { applyMistake } from './mistakes'

const now = new Date('2026-12-15T03:00:00Z')

describe('srs', () => {
  it('schedules a new card and a Good grade moves due forward', () => {
    const c = grade(newCard(now), Rating.Good, now)
    expect(c.reps).toBe(1)
    expect(c.due.getTime()).toBeGreaterThan(now.getTime())
  })
  it('mastered needs Review state AND stability >= 7', () => {
    const base = newCard(now)
    expect(isMastered({ ...base, state: State.Review, stability: 7 })).toBe(true)
    expect(isMastered({ ...base, state: State.Review, stability: 6.9 })).toBe(false)
    expect(isMastered({ ...base, state: State.Relearning, stability: 30 })).toBe(false)
  })
})

describe('implicit grading', () => {
  it('wrong → Again, fast → Good, slow → Hard', () => {
    expect(implicitRating(false, 500)).toBe(Rating.Again)
    expect(implicitRating(true, 1000)).toBe(Rating.Good)
    expect(implicitRating(true, 5000)).toBe(Rating.Hard)
  })
  it('never returns Easy', () => {
    for (const ms of [0, 1, 100, 2999, 3000, 1e6]) expect(implicitRating(true, ms)).not.toBe(Rating.Easy)
  })
})

describe('mistake bank', () => {
  const tags = ['katakana']
  it('a wrong answer creates an entry', () => {
    expect(applyMistake(undefined, false, now, tags, 3)).toMatchObject({ wrongCount: 1, correctSinceWrong: 0, tags })
  })
  it('a correct answer on a non-mistake does nothing', () => {
    expect(applyMistake(undefined, true, now, tags, 3)).toBeNull()
  })
  it('clears after N correct, and a wrong resets the count', () => {
    let m = applyMistake(undefined, false, now, tags, 3)!
    m = applyMistake(m, true, now, tags, 3)!
    m = applyMistake(m, true, now, tags, 3)!
    expect(m.correctSinceWrong).toBe(2)
    m = applyMistake(m, false, now, tags, 3)!
    expect(m).toMatchObject({ wrongCount: 2, correctSinceWrong: 0 })
    m = applyMistake(m, true, now, tags, 3)!
    m = applyMistake(m, true, now, tags, 3)!
    expect(applyMistake(m, true, now, tags, 3)).toBeNull()
  })
})
