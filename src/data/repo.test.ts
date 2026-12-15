import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { Rating } from 'ts-fsrs'
import { db } from './db'
import * as repo from './repo'

const now = new Date('2026-12-15T17:30:00Z') // 00:30 Dec 16 in Bangkok

beforeEach(async () => {
  await Promise.all(db.tables.map(t => t.clear()))
  await repo.createProfile({ targetDate: '2027-06-15', minutesPerDay: 20, startLevel: 'zero' }, now)
})

describe('recordAnswer', () => {
  it('a wrong graded answer creates card, log, mistake and local-day stats', async () => {
    await repo.recordAnswer({ itemId: 'h-ka', correct: false, rating: Rating.Again, ms: 900, game: 'speed', xp: 2 }, now)
    expect(await db.cards.get('h-ka')).toBeDefined()
    expect(await db.mistakes.get('h-ka')).toMatchObject({ wrongCount: 1 })
    const log = (await db.logs.toArray())[0]
    expect(log).toMatchObject({ itemId: 'h-ka', world: 1, correct: false, day: '2026-12-16' })
    expect(await db.days.get('2026-12-16')).toMatchObject({ answers: 1, correct: 0, xp: 2 })
    expect((await repo.getProfile())!.xp).toBe(2)
  })
  it('an ungraded answer (rating null) leaves the card untouched', async () => {
    await repo.recordAnswer({ itemId: 'h-ka', correct: true, rating: Rating.Good, ms: 900, game: 'flashcard', xp: 10 }, now)
    const before = await db.cards.get('h-ka')
    await repo.recordAnswer({ itemId: 'h-ka', correct: false, rating: null, ms: 900, game: 'match', xp: 2 }, now)
    expect(await db.cards.get('h-ka')).toEqual(before)
    expect(await db.mistakes.get('h-ka')).toBeDefined()
  })
})

describe('today quest', () => {
  it('is planned once per local day and then frozen', async () => {
    const q1 = await repo.getTodayQuest(now)
    expect(q1.newItems.length).toBeGreaterThan(0)
    await repo.recordAnswer({ itemId: q1.newItems[0], correct: true, rating: Rating.Good, ms: 900, game: 'flashcard', xp: 10 }, now)
    expect(await repo.getTodayQuest(now)).toEqual(q1)
  })
  it('remaining items exclude ones answered today', async () => {
    const q = await repo.getTodayQuest(now)
    await repo.recordAnswer({ itemId: q.newItems[0], correct: true, rating: Rating.Good, ms: 900, game: 'flashcard', xp: 10 }, now)
    const r = await repo.remainingQuest(now)
    expect(r.newItems).not.toContain(q.newItems[0])
    expect(r.newItems).toHaveLength(q.newItems.length - 1)
  })
})

describe('finishSession + chest', () => {
  it('updates the streak on the local day and allows one chest after the quest', async () => {
    expect(await repo.openTodayChest(now, () => 0.5)).toBeNull() // quest not done
    await repo.finishSession(now, true)
    expect(await repo.getProfile()).toMatchObject({ streak: 1, lastActiveDay: '2026-12-16' })
    expect(await repo.openTodayChest(now, () => 0.5)).toEqual({ xp: 35, freeze: false })
    expect(await repo.openTodayChest(now, () => 0.5)).toBeNull()
  })
})

describe('placement', () => {
  it('correct answers become known cards scheduled in the future; wrong ones stay new', async () => {
    await repo.savePlacement([{ itemId: 'h-a', correct: true }, { itemId: 'h-i', correct: false }], now)
    expect((await db.cards.get('h-a'))!.due.getTime()).toBeGreaterThan(now.getTime())
    expect(await db.cards.get('h-i')).toBeUndefined()
    expect(await db.logs.count()).toBe(2)
  })
})

describe('placement by group', () => {
  it('passing a group skips every item in it', async () => {
    const results = ['h-a', 'h-ka', 'h-sa', 'h-ta'].map(itemId => ({ itemId, correct: true }))
    await repo.savePlacement(results, now)
    expect(await db.cards.count()).toBe(46) // all hiragana/basic
  })
})

describe('changePlan', () => {
  it('replans today when nothing was answered yet, and feasibility is fresh', async () => {
    await repo.changePlan({ targetDate: '2027-01-15', minutesPerDay: 10 }, now)
    const tight = await repo.getTodayQuest(now)
    expect(tight.feasibility.ok).toBe(false)
    await repo.changePlan({ targetDate: tight.feasibility.suggestedDate! }, now)
    expect((await repo.getTodayQuest(now)).feasibility.ok).toBe(true)
  })
  it('keeps today’s quest once answering started, but feasibility is still recomputed', async () => {
    const q = await repo.getTodayQuest(now)
    await repo.recordAnswer({ itemId: q.newItems[0], correct: true, rating: Rating.Good, ms: 900, game: 'flashcard', xp: 10 }, now)
    await repo.changePlan({ targetDate: '2027-01-15', minutesPerDay: 10 }, now)
    const r = await repo.remainingQuest(now)
    expect(r.newItems).toEqual(q.newItems.slice(1))
    expect(r.feasibility.ok).toBe(false)
  })
})
