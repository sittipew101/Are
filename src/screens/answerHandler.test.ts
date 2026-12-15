import { describe, it, expect } from 'vitest'
import { Rating } from 'ts-fsrs'
import { createAnswerHandler } from './answerHandler'
import type { AnswerInput } from '../data/repo'

const ok = async () => {}
const fail = async () => { throw new Error('QuotaExceededError') }

describe('answer handler (fix 2: failed write must not advance)', () => {
  it('returns true and updates stats when the save succeeds', async () => {
    const h = createAnswerHandler(ok)
    expect(await h.handle({ itemId: 'a', game: 'speed', correct: true, ms: 500 })).toBe(true)
    expect(h.stats).toMatchObject({ answers: 1, correct: 1, combo: 1, xp: 10 })
  })
  it('returns false and changes nothing when the save fails', async () => {
    const h = createAnswerHandler(fail)
    expect(await h.handle({ itemId: 'a', game: 'speed', correct: true, ms: 500 })).toBe(false)
    expect(h.stats).toMatchObject({ answers: 0, correct: 0, combo: 0, xp: 0 })
  })
  it('a failed save does not use up the item’s one FSRS grade; the retry is graded', async () => {
    const saved: AnswerInput[] = []
    let broken = true
    const h = createAnswerHandler(async a => { if (broken) throw new Error('x'); saved.push(a) })
    await h.handle({ itemId: 'a', game: 'speed', correct: true, ms: 500 })
    broken = false
    await h.handle({ itemId: 'a', game: 'speed', correct: true, ms: 500 })
    expect(saved[0].rating).toBe(Rating.Good)
  })
  it('only the first answer per item per session is graded', async () => {
    const saved: AnswerInput[] = []
    const h = createAnswerHandler(async a => { saved.push(a) })
    await h.handle({ itemId: 'a', game: 'flashcard', correct: true, ms: 500, explicitRating: Rating.Easy })
    await h.handle({ itemId: 'a', game: 'match', correct: false, ms: 0 })
    expect(saved.map(s => s.rating)).toEqual([Rating.Easy, null])
    expect(h.stats.combo).toBe(0)
  })
})

describe('answer handler: first grade from the first retrieval, criterion of 2 (PEDAGOGY §2)', () => {
  const run = async (newIds: string[], answers: Parameters<ReturnType<typeof createAnswerHandler>['handle']>[0][]) => {
    const saved: AnswerInput[] = []
    const h = createAnswerHandler(async a => { saved.push(a) }, new Set(newIds))
    for (const a of answers) await h.handle(a)
    return saved.map(s => s.rating)
  }
  it('a learn exposure is never graded and does not use up the first grade', async () => {
    expect(await run(['n'], [
      { itemId: 'n', game: 'learn', correct: true, ms: 0, explicitRating: Rating.Good },
      { itemId: 'n', game: 'match', correct: true, ms: 0 },
    ])).toEqual([null, Rating.Good])
  })
  it('a new item is graded twice (match, then the check round), never a third time', async () => {
    expect(await run(['n'], [
      { itemId: 'n', game: 'match', correct: true, ms: 0 },
      { itemId: 'n', game: 'speed', correct: false, ms: 900 },
      { itemId: 'n', game: 'speed', correct: true, ms: 900 },
    ])).toEqual([Rating.Good, Rating.Again, null])
  })
  it('a review item is still graded once', async () => {
    expect(await run(['n'], [
      { itemId: 'r', game: 'match', correct: true, ms: 0 },
      { itemId: 'r', game: 'speed', correct: true, ms: 900 },
    ])).toEqual([Rating.Good, null])
  })
})

describe('answer handler: typing takes longer', () => {
  it('a correct typed answer within 8 s is Good, not Hard', async () => {
    const saved: AnswerInput[] = []
    const h = createAnswerHandler(async a => { saved.push(a) })
    await h.handle({ itemId: 'a', game: 'type', correct: true, ms: 6000 })
    await h.handle({ itemId: 'b', game: 'type', correct: true, ms: 9000 })
    expect(saved.map(s => s.rating)).toEqual([Rating.Good, Rating.Hard])
  })
})
