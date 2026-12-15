import { describe, it, expect } from 'vitest'
import { buildRounds, makeChoices } from './session'

const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`)
const quest = (r: number, m: number, n: number) => ({ reviews: ids('r', r), mistakes: ids('m', m), newItems: ids('n', n) })

describe('buildRounds', () => {
  it('new items (teach + match) sit between the two halves of the reviews; the check round is last', () => {
    const rounds = buildRounds(quest(12, 0, 5), 'normal')
    expect(rounds.map(r => r.game)).toEqual(['match', 'flashcard', 'match', 'speed', 'speed'])
    expect(rounds[1]).toMatchObject({ game: 'flashcard', learn: true, itemIds: ids('n', 5) })
    expect(rounds[2]).toMatchObject({ game: 'match', itemIds: ids('n', 5) })
    expect(rounds[3]).toMatchObject({ game: 'speed', itemIds: ids('r', 12).slice(6) })
    expect(rounds[4]).toMatchObject({ check: true })
  })
  it('ends with an untimed check round of all new items, after the reviews (second retrieval)', () => {
    const rounds = buildRounds(quest(6, 0, 7), 'normal')
    expect(rounds.map(r => r.game)).toEqual(['flashcard', 'match', 'flashcard', 'match', 'speed'])
    expect(rounds[3]).toMatchObject({ itemIds: ids('r', 6) }) // reviews between the new items and their check
    expect(rounds.at(-1)).toEqual({ game: 'speed', itemIds: ids('n', 7), check: true })
    expect(buildRounds(quest(6, 0, 0), 'normal').some(r => r.check)).toBe(false)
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

describe('buildRounds: match boards never show two tiles that look the same', () => {
  const spelling = (id: string) => ({ 'v-mae': '前', 'kj-前': '前', 'v-ue': '上', 'kj-上': '上' })[id] ?? id
  it('keeps a word and its same-spelled kanji off one new-item board (both still on the flashcards)', () => {
    const r = buildRounds({ reviews: [], mistakes: [], newItems: ['v-mae', 'kj-前', 'v-ue', 'kj-上', 'v-x'] }, 'normal', spelling)
    expect(r[0]).toEqual({ game: 'flashcard', itemIds: ['v-mae', 'kj-前', 'v-ue', 'kj-上', 'v-x'], learn: true })
    expect(r[1]).toEqual({ game: 'match', itemIds: ['v-mae', 'v-ue', 'v-x'] })
    expect(r[2]).toEqual({ game: 'speed', itemIds: ['v-mae', 'kj-前', 'v-ue', 'kj-上', 'v-x'], check: true })
  })
  it('drops the board when fewer than 3 distinct tiles remain', () => {
    const r = buildRounds({ reviews: [], mistakes: [], newItems: ['v-mae', 'kj-前', 'v-ue', 'kj-上'] }, 'normal', spelling)
    expect(r.map(x => x.game)).toEqual(['flashcard', 'speed'])
  })
  it('splits review matches the same way and falls back to a flashcard round', () => {
    const r = buildRounds({ reviews: ['v-mae', 'kj-前', 'v-ue', 'kj-上', 'v-x', 'v-y'], mistakes: [], newItems: [] }, 'normal', spelling)
    expect(r).toEqual([{ game: 'match', itemIds: ['v-mae', 'v-ue', 'v-x', 'v-y'] }, { game: 'flashcard', itemIds: ['kj-前', 'kj-上'] }])
  })
})

describe('buildRounds: type-the-reading rounds', () => {
  it('every third typeable review is typed (rounds of up to 5), the rest play as before', () => {
    const reviews = ids('r', 9)
    const r = buildRounds({ reviews, mistakes: [], newItems: [], typeable: reviews }, 'normal')
    expect(r.filter(x => x.game === 'type')).toEqual([{ game: 'type', itemIds: ['r0', 'r3', 'r6'] }])
    expect(r.filter(x => x.game !== 'type').flatMap(x => x.itemIds)).toEqual(['r1', 'r2', 'r4', 'r5', 'r7', 'r8'])
  })
  it('takes every third of the typeable reviews, wherever they sit', () => {
    const reviews = ids('r', 6)
    const r = buildRounds({ reviews, mistakes: [], newItems: [], typeable: ['r1', 'r2', 'r4', 'r5'] }, 'normal')
    expect(r.find(x => x.game === 'type')?.itemIds).toEqual(['r1', 'r5'])
  })
  it('no typing on easy difficulty', () => {
    const reviews = ids('r', 9)
    expect(buildRounds({ reviews, mistakes: [], newItems: [], typeable: reviews }, 'easy').some(x => x.game === 'type')).toBe(false)
  })
})

describe('buildRounds: listen-and-choose', () => {
  it('every fourth review chunk is a listening round when a Japanese voice exists', () => {
    const q = quest(24, 0, 0)
    expect(buildRounds(q, 'normal', undefined, true).map(r => r.game)).toEqual(['match', 'speed', 'match', 'listen'])
    expect(buildRounds(q, 'normal', undefined, false).map(r => r.game)).toEqual(['match', 'speed', 'match', 'speed'])
  })
})
