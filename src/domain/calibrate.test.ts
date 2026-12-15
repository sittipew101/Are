import { describe, it, expect } from 'vitest'
import { calibrate } from './calibrate'
import { WORLDS } from './syllabus'

const logs = (world: number, n: number, ms: number, game = 'speed') => Array.from({ length: n }, () => ({ world, ms, game }))

describe('calibrate (minutes per item from your own answer times)', () => {
  it('keeps the defaults until a world has 30 graded answers', () => {
    expect(calibrate(logs(1, 29, 60_000))).toEqual(WORLDS)
  })
  it('a review costs 1.5 × your median answer time; a new item 3 reviews + the teach card', () => {
    const w = calibrate(logs(1, 30, 4000))[0]
    expect(w.minReview).toBeCloseTo(0.1) // 4 s × 1.5 = 6 s
    expect(w.minNew).toBeCloseTo(0.55) // 3 × 0.1 + 0.25
    expect(calibrate(logs(1, 30, 4000))[1]).toEqual(WORLDS[1]) // other worlds untouched
  })
  it('uses the median, so one long pause does not skew it, and ignores teach-card (learn) logs', () => {
    const w = calibrate([...logs(1, 30, 4000), { world: 1, ms: 600_000, game: 'speed' }, ...logs(1, 50, 90_000, 'learn')])[0]
    expect(w.minReview).toBeCloseTo(0.1)
  })
  it('ignores answers without a time (match pairs log ms 0), so the median is never 0', () => {
    const w = calibrate([...logs(1, 30, 4000), ...logs(1, 60, 0, 'match')])[0]
    expect(w.minReview).toBeCloseTo(0.1)
  })
})
