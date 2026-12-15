import { describe, it, expect } from 'vitest'
import { xpForAnswer, comboMultiplier, levelFromXp, xpForLevel, updateStreak, displayStreak, openChest, type StreakState } from './progress'

const s0: StreakState = { streak: 0, longestStreak: 0, freezes: 0, lastActiveDay: null }

describe('xp + combo', () => {
  it('combo multiplier steps every 5 and caps at 2x', () => {
    expect([0, 4, 5, 10, 20, 100].map(comboMultiplier)).toEqual([1, 1, 1.25, 1.5, 2, 2])
  })
  it('wrong answers still give a little xp (no punishment)', () => {
    expect(xpForAnswer(false, 10)).toBe(2)
    expect(xpForAnswer(true, 0)).toBe(10)
    expect(xpForAnswer(true, 20)).toBe(20)
  })
  it('levels', () => {
    expect([0, 99, 100, 299, 300, 600].map(levelFromXp)).toEqual([1, 1, 2, 2, 3, 4])
    expect(xpForLevel(3)).toBe(300)
  })
})

describe('streak', () => {
  it('starts at 1, same day is unchanged, next day increments', () => {
    let s = updateStreak(s0, '2026-12-15')
    expect(s.streak).toBe(1)
    expect(updateStreak(s, '2026-12-15')).toEqual(s)
    s = updateStreak(s, '2026-12-16')
    expect(s).toMatchObject({ streak: 2, longestStreak: 2, lastActiveDay: '2026-12-16' })
  })
  it('a gap without freezes resets to 1', () => {
    const s = updateStreak({ ...s0, streak: 5, longestStreak: 5, lastActiveDay: '2026-12-10' }, '2026-12-13')
    expect(s).toMatchObject({ streak: 1, longestStreak: 5 })
  })
  it('freezes cover missed days', () => {
    const s = updateStreak({ ...s0, streak: 5, freezes: 2, lastActiveDay: '2026-12-10' }, '2026-12-13')
    expect(s).toMatchObject({ streak: 6, freezes: 0 })
  })
  it('not enough freezes → reset, freezes kept', () => {
    const s = updateStreak({ ...s0, streak: 5, freezes: 1, lastActiveDay: '2026-12-10' }, '2026-12-14')
    expect(s).toMatchObject({ streak: 1, freezes: 1 })
  })
  it('earns a freeze every 7 days, max 2', () => {
    expect(updateStreak({ ...s0, streak: 6, lastActiveDay: '2026-12-14' }, '2026-12-15').freezes).toBe(1)
    expect(updateStreak({ ...s0, streak: 13, freezes: 2, lastActiveDay: '2026-12-14' }, '2026-12-15').freezes).toBe(2)
  })
  it('display shows 0 when the streak is already broken', () => {
    expect(displayStreak({ ...s0, streak: 5, lastActiveDay: '2026-12-13' }, '2026-12-15')).toBe(0)
    expect(displayStreak({ ...s0, streak: 5, lastActiveDay: '2026-12-14' }, '2026-12-15')).toBe(5)
    expect(displayStreak({ ...s0, streak: 5, freezes: 1, lastActiveDay: '2026-12-13' }, '2026-12-15')).toBe(5)
  })
})

describe('chest', () => {
  it('gives a freeze on a low roll unless already at max', () => {
    expect(openChest(() => 0.05, 0)).toEqual({ xp: 0, freeze: true })
    expect(openChest(() => 0.05, 2).freeze).toBe(false)
  })
  it('otherwise gives 20–50 xp', () => {
    expect(openChest(() => 0.5, 0)).toEqual({ xp: 35, freeze: false })
    expect(openChest(() => 0.9999, 0).xp).toBeLessThanOrEqual(50)
  })
})
