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
