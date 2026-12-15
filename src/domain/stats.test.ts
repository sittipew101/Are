import { describe, it, expect } from 'vitest'
import { accuracy, skillBudget, studyDays } from './stats'
import type { ContentItem } from './types'

const kana = (n: number): ContentItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `k${i}`, type: 'kana', world: 1, japanese: 'あ', reading: 'あ', romaji: 'a', meaning_en: '', tags: [], jlpt_level: 5 }))

describe('skillBudget', () => {
  it('splits the ~150 h across skills, per day until the ready date, and says which are in the app yet', () => {
    const b = skillBudget(kana(10), () => false, '2026-12-15', '2027-03-25') // 100 days
    expect(b.map(s => s.hoursLeft)).toEqual([15, 60, 35, 20, 20])
    expect(b[0]).toMatchObject({ world: 1, perDay: 9, inApp: true })
    expect(b[2]).toMatchObject({ world: 3, perDay: 21, inApp: false })
  })
  it('other levels use only their own items (no N5 hour budgets or estimates), as the planner does', () => {
    const n4 = kana(10).map(i => ({ ...i, world: 2, jlpt_level: 4 }))
    expect(skillBudget(n4, () => false, '2026-12-15', '2027-03-25', undefined, false).map(s => s.hoursLeft)).toEqual([0, 10 * 2.5 / 60, 0, 0, 0])
  })
  it('a skill you have fully introduced has no hours left', () => {
    expect(skillBudget(kana(10), () => true, '2026-12-15', '2027-03-25')[0].hoursLeft).toBe(0)
  })
})

describe('studyDays', () => {
  it('the last n days, oldest first, with days you did not study as 0', () => {
    const d = studyDays([{ day: '2026-12-15', minutes: 40 }, { day: '2026-12-13', minutes: 25 }, { day: '2026-11-01', minutes: 9 }], '2026-12-15', 3)
    expect(d).toEqual([{ day: '2026-12-13', minutes: 25 }, { day: '2026-12-14', minutes: 0 }, { day: '2026-12-15', minutes: 40 }])
  })
})

describe('accuracy', () => {
  it('share correct, or null with no answers', () => {
    expect(accuracy([{ correct: true }, { correct: true }, { correct: false }, { correct: true }])).toBe(0.75)
    expect(accuracy([])).toBeNull()
  })
})
