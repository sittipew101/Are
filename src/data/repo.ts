// The only module that touches storage. Swap its internals for a backend later; keep the signatures.
import { calibrate } from '../domain/calibrate'
import { Rating, type Grade } from 'ts-fsrs'
import { db, type DayRecord, type Profile, type Settings, type StartLevel } from './db'
import { allItems, itemById } from '../content'
import { addDays, dayKey, parseDay } from '../domain/dates'
import { grade, intervalCap, newCard } from '../domain/srs'
import { applyMistake } from '../domain/mistakes'
import { planDay, planSession, type Quest } from '../domain/planner'
import { unlockedWorlds } from '../domain/unlock'
import { openChest, updateStreak } from '../domain/progress'
import type { Game, UserCard } from '../domain/types'
import { knownItems } from '../domain/placement'

export const DEFAULT_SETTINGS: Settings = { furigana: true, romaji: true, unlockThreshold: 0.8, mistakeClearN: 3 }
// shortcut: only the latest 500 answers feed difficulty/unlock; switch to per-world indexed queries if that ever matters.
const LOG_WINDOW = 500

export const getProfile = () => db.profile.get('me')

export async function createProfile(p: { targetDate: string; minutesPerDay: number; startLevel: StartLevel }, now = new Date()) {
  await db.profile.put({
    id: 'me', ...p, settings: DEFAULT_SETTINGS, xp: 0, createdAt: now,
    streak: 0, longestStreak: 0, freezes: 0, lastActiveDay: null,
  })
}

export const updateProfile = (changes: Partial<Omit<Profile, 'id'>>) => db.profile.update('me', changes)

const emptyDay = (day: string): DayRecord => ({ day, xp: 0, answers: 0, correct: 0, sessions: 0, questDone: false, chestOpened: false })
const getDay = async (day: string) => (await db.days.get(day)) ?? emptyDay(day)

async function planContext(now: Date) {
  const profile = (await getProfile())!
  const cards = Object.fromEntries((await db.cards.toArray()).map(c => [c.itemId, c]))
  const logs = (await db.logs.orderBy('id').reverse().limit(LOG_WINDOW).toArray()).reverse().filter(l => l.game !== 'learn')
  return {
    profile, cards,
    input: {
      today: dayKey(now), targetDate: profile.targetDate, minutesPerDay: profile.minutesPerDay,
      items: allItems, cards, mistakes: await db.mistakes.toArray(),
      recentLogs: logs.filter(l => l.game !== 'placement').slice(-50),
      unlockedWorlds: unlockedWorlds(allItems.filter(i => i.jlpt_level === (profile.level ?? 5)), cards, logs, profile.settings.unlockThreshold), now,
      level: profile.level ?? 5,
      worlds: calibrate(logs.filter(l => l.game !== 'placement')),
    },
  }
}

// Planned once per local day, then frozen (learning cards due again in minutes must not grow the quest).
export async function getTodayQuest(now = new Date()): Promise<Quest> {
  const day = await getDay(dayKey(now))
  if (day.quest) return day.quest
  const quest = planDay((await planContext(now)).input)
  await db.days.put({ ...day, quest })
  return quest
}

// Items of the frozen day plan not answered yet today (decides whether the day's plan is done).
const unanswered = async (q: Quest, day: string): Promise<Quest> => {
  // A learn exposure alone doesn't count: the item still needs its first retrieval.
  const done = new Set((await db.logs.where('day').equals(day).toArray()).filter(l => l.game !== 'learn').map(l => l.itemId))
  const keep = (ids: string[]) => ids.filter(id => !done.has(id))
  return { ...q, reviews: keep(q.reviews), mistakes: keep(q.mistakes), newItems: keep(q.newItems) }
}

// Changing target/minutes replans today only if nothing was answered yet.
export async function changePlan(changes: { targetDate?: string; minutesPerDay?: number; examDate?: string; level?: number; sessionMinutes?: number }, now = new Date()) {
  await updateProfile(changes)
  const day = await db.days.get(dayKey(now))
  if (day && !day.answers) await db.days.put({ ...day, quest: undefined })
}

export const SESSION_MINUTES = 50

// When the next card falls due (for "come back at …" when nothing is due now).
export const nextDueAt = async (now = new Date()) => (await db.cards.where('due').above(now).first())?.due

// The next session, planned when it starts: due now (incl. items missed earlier today), then today's new items.
export async function sessionQuest(now = new Date()): Promise<Quest> {
  const day = await getTodayQuest(now)
  const { profile, input } = await planContext(now)
  // Until the day is done a session fits what is left of the daily minutes; after that, a full extra session.
  const studied = (await db.days.get(dayKey(now)))?.minutes ?? 0
  const session = profile.sessionMinutes ?? SESSION_MINUTES
  const left = profile.minutesPerDay - studied
  return planSession(input, left > 0 ? Math.min(session, left) : session, day.newItems)
}

export async function quickQuest(now = new Date()): Promise<Quest> {
  return planDay({ ...(await planContext(now)).input, quick: true })
}

export async function currentUnlockedWorlds(): Promise<number[]> {
  return (await planContext(new Date())).input.unlockedWorlds
}

export interface AnswerInput { itemId: string; correct: boolean; rating: Grade | null; ms: number; game: Game; xp: number }

// day = the session's day (captured at session start), so a session crossing midnight stays on one day.
export async function recordAnswer(a: AnswerInput, now = new Date(), day = dayKey(now)) {
  const item = itemById.get(a.itemId)
  if (!item) return
  await db.transaction('rw', [db.cards, db.logs, db.mistakes, db.days, db.profile], async () => {
    const profile = (await getProfile())!
    if (a.rating !== null) {
      const prev = await db.cards.get(a.itemId)
      const card = grade(prev ?? newCard(now), a.rating, now, intervalCap(day, profile.targetDate, profile.examDate))
      await db.cards.put({ ...card, itemId: a.itemId, introducedAt: prev?.introducedAt ?? now } as UserCard)
    }
    await db.logs.add({ itemId: a.itemId, world: item.world, correct: a.correct, rating: a.rating, ms: a.ms, game: a.game, at: now, day })
    const m = applyMistake(await db.mistakes.get(a.itemId), a.correct, now, item.tags, profile.settings.mistakeClearN)
    if (m) await db.mistakes.put({ ...m, itemId: a.itemId })
    else await db.mistakes.delete(a.itemId)
    const d = await getDay(day)
    await db.days.put({ ...d, xp: d.xp + a.xp, answers: d.answers + 1, correct: d.correct + (a.correct ? 1 : 0) })
    // Streak updates on every answer, so closing the app mid-session still counts the day.
    const s = updateStreak(profile, day)
    await db.profile.update('me', { xp: profile.xp + a.xp, streak: s.streak, longestStreak: s.longestStreak, freezes: s.freezes, lastActiveDay: s.lastActiveDay })
  })
}

// The day is done when the daily minutes are studied, or every item planned for it was actually answered on
// questDay (a timed-out speed round leaves items open). minutes = the session's real length; a session left
// open counts at most 1.5× its planned length. questDay = the session's start day.
export async function finishSession(questDay: string, minutes = 0) {
  await db.transaction('rw', [db.days, db.logs, db.profile], async () => {
    const p = (await getProfile())!
    const d = await getDay(questDay)
    const total = (d.minutes ?? 0) + Math.min(minutes, 1.5 * (p.sessionMinutes ?? SESSION_MINUTES))
    const left = d.quest ? await unanswered(d.quest, questDay) : null
    const done = total >= p.minutesPerDay || (!!left && left.reviews.length + left.mistakes.length + left.newItems.length === 0)
    await db.days.put({ ...d, sessions: d.sessions + 1, minutes: total, questDone: d.questDone || done })
  })
}

export async function openTodayChest(now = new Date(), rand: () => number = Math.random) {
  return db.transaction('rw', [db.days, db.profile], async () => {
    const d = await getDay(dayKey(now))
    if (!d.questDone || d.chestOpened) return null
    const p = (await getProfile())!
    const reward = openChest(rand, p.freezes)
    await db.days.put({ ...d, chestOpened: true, xp: d.xp + reward.xp })
    await db.profile.update('me', { xp: p.xp + reward.xp, freezes: p.freezes + (reward.freeze ? 1 : 0) })
    return reward
  })
}

// Known items are introduced (Good, not Easy → not "mastered") with a first review spread over the next 7 days
// so they get confirmed early without landing on one day.
export async function savePlacement(results: { itemId: string; correct: boolean }[], now = new Date()) {
  const day = dayKey(now)
  const known = knownItems(allItems, results)
  await db.transaction('rw', [db.cards, db.logs], async () => {
    for (const [i, id] of known.entries())
      await db.cards.put({ ...grade(newCard(now), Rating.Good, now), due: parseDay(addDays(day, 1 + (i % 7))), itemId: id, introducedAt: now } as UserCard)
    for (const r of results) {
      const item = itemById.get(r.itemId)
      if (!item) continue
      await db.logs.add({ itemId: r.itemId, world: item.world, correct: r.correct, rating: r.correct ? Rating.Good : null, ms: 0, game: 'placement', at: now, day })
    }
  })
}

export const saveMnemonic = (itemId: string, text: string) => db.mnemonics.put({ itemId, text, at: new Date() })
export const saveMeaningFix = (itemId: string, meaning_th: string) => db.meaningFixes.put({ itemId, meaning_th, at: new Date() })
