import { describe, it, expect } from 'vitest'
import { planDay, planSession, pickMinutes, requiredMinutesPerDay, type PlanInput } from './planner'
import { unlockedWorlds } from './unlock'
import { newCard } from './srs'
import { WORLDS } from './syllabus'
import type { ContentItem, UserCard } from './types'

const now = new Date('2026-12-15T03:00:00Z')
const kana = (n: number, world = 1): ContentItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `w${world}-${i}`, type: 'kana', world, japanese: 'あ', reading: 'あ', romaji: 'a', meaning_en: '', tags: [], jlpt_level: 5 }))
const card = (itemId: string, due: Date): UserCard => ({ ...newCard(now), due, itemId, introducedAt: now })
const base = (over: Partial<PlanInput> = {}): PlanInput => ({
  today: '2026-12-15', targetDate: '2027-06-13', minutesPerDay: 30, items: kana(208), cards: {},
  mistakes: [], recentLogs: [], unlockedWorlds: [1], now, ...over,
})

describe('planDay pacing', () => {
  it('introduces fewer new items when more days are left', () => {
    const soon = planDay(base({ targetDate: '2027-03-15' })).newItems.length
    const late = planDay(base({ targetDate: '2027-12-15' })).newItems.length
    expect(soon).toBeGreaterThan(late)
    expect(late).toBeGreaterThan(0)
  })
  it('takes new items in syllabus order', () => {
    expect(planDay(base()).newItems.slice(0, 3)).toEqual(['w1-0', 'w1-1', 'w1-2'])
  })
  it('never plans more than the daily budget', () => {
    const q = planDay(base({ targetDate: '2026-12-20', minutesPerDay: 10 }))
    expect(q.estMinutes).toBeLessThanOrEqual(10)
  })
  it('returns 0 new items when no unlocked content is left, without crashing', () => {
    const items = kana(5)
    const cards = Object.fromEntries(items.map(i => [i.id, card(i.id, new Date('2027-01-01'))]))
    const q = planDay(base({ items, cards }))
    expect(q.newItems).toEqual([])
  })
  it('does not introduce items from locked worlds', () => {
    const q = planDay(base({ items: kana(3, 2), unlockedWorlds: [1] }))
    expect(q.newItems).toEqual([])
  })
})

describe('catch-up', () => {
  it('caps overdue reviews at 70% of the budget, most overdue first', () => {
    const items = kana(208)
    const cards: Record<string, UserCard> = {}
    items.slice(0, 200).forEach((it, i) => { cards[it.id] = card(it.id, new Date(now.getTime() - (i + 1) * 3600_000)) })
    const q = planDay(base({ items, cards, minutesPerDay: 15 }))
    expect(q.reviews.length).toBe(Math.floor((15 * 0.7) / 0.15)) // 70 of 200 due
    expect(q.reviews[0]).toBe('w1-199') // most overdue
    expect(q.estMinutes).toBeLessThanOrEqual(15)
  })
})

describe('quick session', () => {
  it('has no new items and fits in 5 minutes', () => {
    const items = kana(208)
    const cards = Object.fromEntries(items.slice(0, 100).map(i => [i.id, card(i.id, new Date(now.getTime() - 1000))]))
    const q = planDay(base({ items, cards, quick: true }))
    expect(q.newItems).toEqual([])
    expect(q.reviews.length).toBeGreaterThan(0)
    expect(q.estMinutes).toBeLessThanOrEqual(5)
  })
})

describe('mistakes', () => {
  it('adds up to 5 mistake items not already in reviews', () => {
    const items = kana(20)
    const cards = Object.fromEntries(items.map(i => [i.id, card(i.id, new Date('2027-01-01'))]))
    const mistakes = items.slice(0, 8).map(i => ({ itemId: i.id, wrongCount: 1, correctSinceWrong: 0, tags: [], lastWrongAt: now }))
    expect(planDay(base({ items, cards, mistakes })).mistakes).toHaveLength(5)
  })
})

describe('difficulty', () => {
  const logs = (acc: number) => Array.from({ length: 50 }, (_, i) => ({ correct: i < acc * 50 }))
  it('low accuracy → easy + fewer new items; high → hard + more', () => {
    const normal = planDay(base({ recentLogs: logs(0.8) }))
    const easy = planDay(base({ recentLogs: logs(0.5) }))
    const hard = planDay(base({ recentLogs: logs(0.96) }))
    expect([easy.difficulty, normal.difficulty, hard.difficulty]).toEqual(['easy', 'normal', 'hard'])
    expect(easy.newItems.length).toBeLessThan(normal.newItems.length)
    expect(hard.newItems.length).toBeGreaterThan(normal.newItems.length)
  })
  it('stays normal with fewer than 10 answers', () => {
    expect(planDay(base({ recentLogs: [{ correct: false }] })).difficulty).toBe('normal')
  })
})

describe('feasibility', () => {
  it('a fresh start needs the whole ~150 h of the N5 syllabus, not just the app items (PEDAGOGY §0)', () => {
    expect(requiredMinutesPerDay(kana(208), () => false, '2026-12-15', '2027-03-25') * 100).toBeCloseTo(150 * 60) // 100 days
  })
  it('when your own answer times make the items slower than the hour budget, the items win', () => {
    const slow = WORLDS.map(w => ({ ...w, minNew: 20, minReview: 5 }))
    expect(requiredMinutesPerDay(kana(208), () => false, '2026-12-15', '2027-03-25', slow)).toBeGreaterThan(150 * 60 / 100)
  })
  it('a skill counts only its share not yet introduced', () => {
    const half = (id: string) => Number(id.split('-')[1]) < 104
    const full = requiredMinutesPerDay(kana(208), () => false, '2026-12-15', '2027-03-25')
    expect(full - requiredMinutesPerDay(kana(208), half, '2026-12-15', '2027-03-25')).toBeCloseTo(15 * 60 / 2 / 100)
  })
  it('is ok with a generous target', () => {
    expect(planDay(base({ targetDate: '2028-12-15', minutesPerDay: 60 })).feasibility.ok).toBe(true)
  })
  it('warns and suggests a later date when the load exceeds the minutes', () => {
    const f = planDay(base({ targetDate: '2027-02-15', minutesPerDay: 15 })).feasibility
    expect(f.ok).toBe(false)
    expect(f.requiredPerDay).toBeGreaterThan(15)
    expect(f.suggestedDate! > '2027-02-15').toBe(true)
  })
  it('a past ready date is maintenance (user decision 2026-12-15), not an infeasible warning', () => {
    const q = planDay(base({ targetDate: '2026-12-01' }))
    expect(q.feasibility.ok).toBe(true)
    expect(q.newItems).toEqual([])
    expect(q.estMinutes).toBeLessThanOrEqual(30)
  })
})

describe('unlockedWorlds (A1)', () => {
  const items = [...kana(10, 1), ...kana(10, 2)]
  const intro = (n: number) => Object.fromEntries(items.slice(0, n).map(i => [i.id, card(i.id, now)]))
  const logs = (n: number, acc: number) => Array.from({ length: n }, (_, i) => ({ world: 1, correct: i < acc * n }))
  it('a level with no kana world (N4) opens its first world with content', () => {
    expect(unlockedWorlds(kana(5, 2), {}, [], 0.8)).toEqual([1, 2])
  })
  it('world 1 is always unlocked', () => {
    expect(unlockedWorlds(items, {}, [], 0.8)).toEqual([1])
  })
  it('unlocks world 2 when ≥80% introduced AND accuracy ≥80%', () => {
    expect(unlockedWorlds(items, intro(8), logs(30, 0.85), 0.8)).toEqual([1, 2])
  })
  it('stays locked if introduced is below threshold', () => {
    expect(unlockedWorlds(items, intro(7), logs(30, 0.9), 0.8)).toEqual([1])
  })
  it('stays locked if accuracy is below threshold or too few answers', () => {
    expect(unlockedWorlds(items, intro(10), logs(30, 0.7), 0.8)).toEqual([1])
    expect(unlockedWorlds(items, intro(10), logs(10, 1), 0.8)).toEqual([1])
  })
  it('only the last 50 answers of the world count', () => {
    const old = Array.from({ length: 100 }, () => ({ world: 1, correct: false }))
    expect(unlockedWorlds(items, intro(10), [...old, ...logs(50, 0.9)], 0.8)).toEqual([1, 2])
  })
})

describe('onboarding defaults (fix 1)', () => {
  const OPTIONS = [10, 15, 20, 30, 45, 60]
  it('picks the smallest option that makes a fresh start feasible', () => {
    const req = requiredMinutesPerDay(kana(208), () => false, '2026-12-15', '2027-06-13') // 180 days
    expect(req).toBeCloseTo(150 * 60 / 180) // the 150 h budget, not the app's item estimate
    expect(pickMinutes(req, OPTIONS)).toBe(60)
  })
  it('the picked default never shows the warning on day one', () => {
    for (const target of ['2027-03-15', '2027-06-13', '2027-12-15', '2028-06-15']) {
      const m = pickMinutes(requiredMinutesPerDay(kana(208), () => false, '2026-12-15', target), OPTIONS)
      if (m === null) continue
      expect(planDay(base({ targetDate: target, minutesPerDay: m })).feasibility.ok).toBe(true)
    }
  })
  it('returns null when even the largest option is not enough', () => {
    expect(pickMinutes(999, OPTIONS)).toBeNull()
  })
})

describe('planDay: which reviews can be typed', () => {
  it('lists due reviews that are kanji/words in Review state (type-the-reading)', () => {
    const word = (id: string): ContentItem => ({ id, type: 'vocab', world: 2, japanese: '切手', reading: 'きって', romaji: 'kitte', meaning_en: '', tags: [], jlpt_level: 5 })
    const items = [word('v-a'), word('v-b'), ...kana(1)]
    const past = new Date('2026-12-14')
    const cards = {
      'v-a': { ...card('v-a', past), state: 2 }, // Review
      'v-b': card('v-b', past), // New/Learning
      'w1-0': { ...card('w1-0', past), state: 2 },
    } as Record<string, UserCard>
    const q = planDay(base({ items, cards, unlockedWorlds: [1, 2] }))
    expect(q.reviews.sort()).toEqual(['v-a', 'v-b', 'w1-0'])
    expect(q.typeable).toEqual(['v-a'])
  })
})

describe('planDay: after the ready date (maintenance) and levels as data', () => {
  it('after the ready date: no new items, no feasibility warning, reviews continue', () => {
    const items = kana(10)
    const cards = { 'w1-0': card('w1-0', new Date('2026-12-14')) }
    const q = planDay(base({ items, cards, targetDate: '2026-12-14' }))
    expect(q.maintenance).toBe(true)
    expect(q.newItems).toEqual([])
    expect(q.feasibility.ok).toBe(true)
    expect(q.reviews).toEqual(['w1-0'])
  })
  it('introduces new items only from the active level, and still reviews every level', () => {
    const n5 = kana(3)
    const n4: ContentItem[] = Array.from({ length: 3 }, (_, i) => ({ ...kana(1, 2)[0], id: `n4-${i}`, jlpt_level: 4 }))
    const cards = { 'w1-0': card('w1-0', new Date('2026-12-14')) }
    const q = planDay(base({ items: [...n5, ...n4], cards, level: 4, unlockedWorlds: [1, 2], targetDate: '2026-12-16' }))
    expect(q.newItems).toEqual(['n4-0', 'n4-1', 'n4-2'])
    expect(q.reviews).toEqual(['w1-0'])
  })
})

describe('planSession (several sessions a day)', () => {
  const items = kana(40)
  it("takes reviews due now, then today's new items not yet introduced, within one session's minutes", () => {
    const cards = { 'w1-0': card('w1-0', new Date(now.getTime() - 60_000)), 'w1-5': card('w1-5', new Date(now.getTime() + 3600_000)) }
    const s = planSession(base({ items, cards }), 5, ['w1-1', 'w1-5', 'w1-6', 'w1-7'])
    expect(s.reviews).toEqual(['w1-0']) // w1-5 is in a learning step, due in an hour
    expect(s.newItems).toEqual(['w1-1', 'w1-6', 'w1-7']) // w1-5 already introduced
    expect(s.estMinutes).toBeLessThanOrEqual(5)
  })
  it('an item missed earlier today comes back in a later session once its learning step is due', () => {
    const missed = { 'w1-3': card('w1-3', new Date(now.getTime() + 10 * 60_000)) }
    expect(planSession(base({ items, cards: missed }), 50, []).reviews).toEqual([])
    const later = new Date(now.getTime() + 15 * 60_000)
    expect(planSession(base({ items, cards: missed, now: later }), 50, []).reviews).toEqual(['w1-3'])
  })
  it('fits one session: a big backlog is split across sessions', () => {
    const cards = Object.fromEntries(items.map(i => [i.id, card(i.id, new Date(now.getTime() - 1000))]))
    const s = planSession(base({ items, cards }), 2, [])
    expect(s.reviews.length).toBeLessThan(40)
    expect(s.estMinutes).toBeLessThanOrEqual(2)
  })
})
