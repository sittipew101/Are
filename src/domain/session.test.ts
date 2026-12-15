import { describe, it, expect } from 'vitest'
import { buildRounds, makeChoices, firstGrade } from './session'

const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
const quest = (r: number, m: number, n: number) => ({ reviews: ids('r', r), mistakes: ids('m', m), newItems: ids('n', n) })

describe('buildRounds', () => {
  it('reviews come first, then new items as learn flashcards + match practice', () => {
    const rounds = buildRounds(quest(6, 0, 5), 'normal')
    expect(rounds[0]).toMatchObject({ game: 'match', itemIds: ids('r', 6) })
    expect(rounds[1]).toMatchObject({ game: 'flashcard', learn: true, itemIds: ids('n', 5) })
    expect(rounds[2]).toMatchObject({ game: 'match', itemIds: ids('n', 5) })
  })
  it('alternates match and speed for review chunks; tiny chunks become flashcards', () => {
    expect(buildRounds(quest(14, 0, 0), 'normal').map(r => r.game)).toEqual(['match', 'speed', 'flashcard'])
  })
  it('easy difficulty uses flashcards only for reviews', () => {
    expect(buildRounds(quest(12, 3, 0), 'easy').every(r => r.game === 'flashcard')).toBe(true)
  })
  it('includes mistakes with reviews', () => {
    expect(buildRounds(quest(2, 2, 0), 'normal')[0].itemIds).toEqual(['r0', 'r1', 'm0', 'm1'])
  })
})

describe('makeChoices', () => {
  it('returns 4 unique options containing the answer', () => {
    const pool = ['a', 'a', 'ka', 'ki', 'ku', 'ke', 'ko']
    for (let i = 0; i < 20; i++) {
      const c = makeChoices('ka', pool, Math.random)
      expect(c).toHaveLength(4)
      expect(new Set(c).size).toBe(4)
      expect(c).toContain('ka')
    }
  })
  it('works with a small pool', () => {
    expect(makeChoices('a', ['a', 'i'], Math.random).sort()).toEqual(['a', 'i'])
  })
})

describe('firstGrade (only first answer per item per session updates FSRS)', () => {
  it('returns true once per item', () => {
    const seen = new Set<string>()
    expect([firstGrade(seen, 'x'), firstGrade(seen, 'x'), firstGrade(seen, 'y')]).toEqual([true, false, true])
  })
})
