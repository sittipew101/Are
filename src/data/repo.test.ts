import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import { Rating } from 'ts-fsrs'
import { db } from './db'
import * as repo from './repo'
import { isMastered } from '../domain/srs'
import { dayKey } from '../domain/dates'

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
    const r = await repo.sessionQuest(now)
    expect(r.newItems).not.toContain(q.newItems[0])
    expect(r.newItems).toHaveLength(q.newItems.length - 1)
  })
})

const answerAll = async (ids: string[], at = now, day?: string) => {
  for (const itemId of ids) await repo.recordAnswer({ itemId, correct: true, rating: Rating.Good, ms: 900, game: 'speed', xp: 10 }, at, day)
}
const all = (q: { reviews: string[]; mistakes: string[]; newItems: string[] }) => [...q.reviews, ...q.mistakes, ...q.newItems]

describe('finishSession + chest', () => {
  it('updates the streak on the local day and allows one chest after the quest', async () => {
    expect(await repo.openTodayChest(now, () => 0.5)).toBeNull() // quest not done
    await answerAll(all(await repo.getTodayQuest(now)))
    await repo.finishSession('2026-12-16')
    expect(await repo.getProfile()).toMatchObject({ streak: 1, lastActiveDay: '2026-12-16' })
    expect(await repo.openTodayChest(now, () => 0.5)).toEqual({ xp: 35, freeze: false })
    expect(await repo.openTodayChest(now, () => 0.5)).toBeNull()
  })
})

describe('quest completion is based on answered items (fix 4)', () => {
  it('a session that leaves quest items unanswered (speed-round timeout) does not complete the quest', async () => {
    const ids = all(await repo.getTodayQuest(now))
    await answerAll(ids.slice(0, -1))
    await repo.finishSession('2026-12-16')
    expect((await db.days.get('2026-12-16'))!.questDone).toBe(false)
    await answerAll(ids.slice(-1))
    await repo.finishSession('2026-12-16')
    expect((await db.days.get('2026-12-16'))!.questDone).toBe(true)
  })
})

describe('interval cap from the ready date', () => {
  it('a new item graded Easy is not scheduled past the ready date (4 days away)', async () => {
    await repo.updateProfile({ targetDate: '2026-12-20' })
    await repo.recordAnswer({ itemId: 'h-ka', correct: true, rating: Rating.Easy, ms: 900, game: 'flashcard', xp: 10 }, now)
    expect((await db.cards.get('h-ka'))!.scheduled_days).toBeLessThanOrEqual(4)
  })
  it('with an exam date set further away, the exam date is the cap', async () => {
    await repo.updateProfile({ targetDate: '2026-12-20', examDate: '2027-07-04' })
    let t = now
    for (let k = 0; k < 4; k++) { await repo.recordAnswer({ itemId: 'h-ka', correct: true, rating: Rating.Easy, ms: 900, game: 'flashcard', xp: 10 }, t); t = (await db.cards.get('h-ka'))!.due }
    expect((await db.cards.get('h-ka'))!.scheduled_days).toBeGreaterThan(4)
  })
})

describe('learn exposures (PEDAGOGY §2)', () => {
  it('a taught but never retrieved item creates no card and stays in today\'s quest', async () => {
    const q = await repo.getTodayQuest(now)
    const id = q.newItems[0]
    await repo.recordAnswer({ itemId: id, correct: true, rating: null, ms: 0, game: 'learn', xp: 0 }, now)
    expect(await db.cards.get(id)).toBeUndefined()
    expect((await repo.sessionQuest(now)).newItems).toContain(id)
  })
})

describe('sessions (several a day)', () => {
  it('a session counts its real minutes (capped at 1.5× the session) and the day is done at the daily minutes', async () => {
    await repo.updateProfile({ minutesPerDay: 60, sessionMinutes: 25 })
    await repo.getTodayQuest(now)
    await repo.finishSession('2026-12-16', 30)
    expect(await db.days.get('2026-12-16')).toMatchObject({ minutes: 30, sessions: 1, questDone: false })
    await repo.finishSession('2026-12-16', 200) // left open: counts at most 37.5
    expect((await db.days.get('2026-12-16'))!.minutes).toBe(67.5)
    expect((await db.days.get('2026-12-16'))!.questDone).toBe(true)
  })
  it('a session never plans more than what is left of a small daily budget', async () => {
    await repo.updateProfile({ minutesPerDay: 10, sessionMinutes: 50 })
    expect((await repo.sessionQuest(now)).estMinutes).toBeLessThanOrEqual(10)
  })
  it("each session takes today's new items not yet introduced, and brings back what was missed once it is due", async () => {
    await repo.updateProfile({ sessionMinutes: 50 })
    const day = await repo.getTodayQuest(now)
    const first = await repo.sessionQuest(now)
    expect(first.newItems).toEqual(day.newItems)
    const missed = first.newItems[0]
    await repo.recordAnswer({ itemId: missed, correct: false, rating: Rating.Again, ms: 900, game: 'match', xp: 2 }, now)
    const soon = await repo.sessionQuest(now)
    expect(soon.newItems).not.toContain(missed)
    const later = await repo.sessionQuest(new Date(now.getTime() + 20 * 60_000))
    expect(later.reviews).toContain(missed)
  })
})

describe('placement', () => {
  it('known items are introduced, not mastered, and get an early review spread over the next week (fix 3)', async () => {
    const results = ['h-a', 'h-ka', 'h-sa', 'h-ta'].map(itemId => ({ itemId, correct: true }))
    await repo.savePlacement(results, now)
    const cards = await db.cards.toArray()
    expect(cards.some(isMastered)).toBe(false)
    const days = new Set(cards.map(c => dayKey(c.due)))
    expect([...days].every(d => d >= '2026-12-17' && d <= '2026-12-23')).toBe(true) // tomorrow … +7
    expect(days.size).toBe(7)
  })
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
    const r = await repo.sessionQuest(now)
    expect(r.newItems).toEqual(q.newItems.slice(1))
    expect(r.feasibility.ok).toBe(false)
  })
})

describe('review fixes', () => {
  it('a quest finished after midnight marks the quest’s own day done, not the next day', async () => {
    const dec15 = new Date('2026-12-15T15:00:00Z') // 22:00 Dec 15 Bangkok
    const ids = all(await repo.getTodayQuest(dec15))
    await answerAll(ids, now, '2026-12-15') // answered at 00:30 Dec 16, session started Dec 15
    await repo.finishSession('2026-12-15')
    expect((await db.days.get('2026-12-15'))?.questDone).toBe(true)
    expect((await db.days.get('2026-12-16'))?.questDone).toBeFalsy()
  })
  it('answering updates the streak even if the session never finishes (app closed)', async () => {
    await repo.recordAnswer({ itemId: 'h-a', correct: true, rating: Rating.Good, ms: 900, game: 'speed', xp: 10 }, now)
    expect(await repo.getProfile()).toMatchObject({ streak: 1, lastActiveDay: '2026-12-16' })
  })
  it('learn exposures ("got it") do not count as answers for difficulty', async () => {
    for (let i = 0; i < 12; i++)
      await repo.recordAnswer({ itemId: `h-${['a', 'i', 'u', 'e', 'o', 'ka', 'ki', 'ku', 'ke', 'ko', 'sa', 'shi'][i]}`, correct: true, rating: Rating.Good, ms: 900, game: 'learn', xp: 10 }, now)
    expect((await repo.quickQuest(now)).difficulty).toBe('normal') // would be 'hard' if 12/12 counted
  })
})
