import { describe, it, expect } from 'vitest'
import { Rating, State } from 'ts-fsrs'
import { newCard, grade, intervalCap, isMastered, MIN_CAP_DAYS } from './srs'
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

describe('interval cap (ready date / exam date)', () => {
  const today = '2026-12-15'
  it('caps by the exam date if it is still ahead, else the ready date, else not at all', () => {
    expect(intervalCap(today, '2027-01-15')).toBe(31)
    expect(intervalCap(today, '2027-01-15', '2027-07-04')).toBe(201)
    expect(intervalCap(today, '2027-01-15', '2026-12-01')).toBe(31) // exam passed → ready date
    expect(intervalCap(today, '2026-12-14')).toBeUndefined() // ready date passed, no exam: maintenance, no cap
  })
  it('never goes below 3 days, even on the day itself (never "everything due daily")', () => {
    expect(intervalCap(today, '2026-12-15')).toBe(MIN_CAP_DAYS)
    expect(intervalCap(today, '2026-12-16')).toBe(MIN_CAP_DAYS)
    expect(MIN_CAP_DAYS).toBeGreaterThanOrEqual(3)
  })
  it('grade respects the cap even for a mature card graded Easy, and is uncapped without one', () => {
    const at = new Date('2026-12-15T09:00:00')
    let c = newCard(at), t = at
    for (let k = 0; k < 6; k++) { c = grade(c, Rating.Easy, t); t = c.due }
    const capped = grade(c, Rating.Easy, t, 3), free = grade(c, Rating.Easy, t)
    expect(capped.scheduled_days).toBeLessThanOrEqual(3)
    expect(capped.scheduled_days).toBeGreaterThanOrEqual(1)
    expect(free.scheduled_days).toBeGreaterThan(30)
  })
})
