import { addDays, daysBetween } from './dates'
import { remainingByWorld, skillMinutes, WORLDS, type WorldInfo } from './syllabus'
import type { ContentItem, Mistake, UserCard } from './types'
import { canType } from './reading'

export type Difficulty = 'easy' | 'normal' | 'hard'

export interface PlanInput {
  today: string
  targetDate: string
  minutesPerDay: number
  quick?: boolean
  items: ContentItem[]
  cards: Record<string, UserCard>
  mistakes: Mistake[]
  recentLogs: { correct: boolean }[]
  unlockedWorlds: number[]
  now: Date
  level?: number // active JLPT level: new items come only from it; reviews cover every level (default 5)
  worlds?: WorldInfo[] // minutes per item, calibrated from your answer times (default: the estimates)
}

const infoOf = (p: PlanInput, world: number) => (p.worlds ?? WORLDS)[world - 1]

export interface Quest {
  reviews: string[]
  mistakes: string[]
  newItems: string[]
  typeable?: string[] // reviews that can be typed (kanji/words in Review state)
  maintenance?: boolean // past the ready date: reviews only, no new-item pressure
  estMinutes: number
  difficulty: Difficulty
  feasibility: { ok: boolean; requiredPerDay: number; suggestedDate?: string }
}

export const QUICK_MINUTES = 5
const REVIEW_SHARE = 0.7
const MAX_MISTAKES = 5
const EPS = 1e-9
const FACTOR: Record<Difficulty, number> = { easy: 0.7, normal: 1, hard: 1.2 }

export function difficultyOf(logs: { correct: boolean }[]): Difficulty {
  if (logs.length < 10) return 'normal'
  const acc = logs.filter(l => l.correct).length / logs.length
  return acc < 0.7 ? 'easy' : acc > 0.9 ? 'hard' : 'normal'
}

const sum = (m: Map<number, number>) => [...m.values()].reduce((a, b) => a + b, 0)

// Minutes/day needed to finish the whole syllabus by targetDate (same formula as the feasibility check).
export function requiredMinutesPerDay(items: ContentItem[], introduced: (id: string) => boolean, today: string, targetDate: string, worlds = WORLDS): number {
  return sum(skillMinutes(items, introduced, true, worlds)) / Math.max(1, daysBetween(today, targetDate))
}

// Smallest option that covers the requirement, or null if none does.
export const pickMinutes = (required: number, options: number[]): number | null =>
  options.find(m => m + EPS >= required) ?? null

// Steps 1–2 shared by the day plan and each session: due reviews (most overdue first, capped at reviewShare of the
// budget so a backlog spreads out), then Mistake Bank items.
function reviewsAndMistakes(p: PlanInput, budget: number, reviewShare: number) {
  const byId = new Map(p.items.map(i => [i.id, i]))
  const reviewCost = (id: string) => infoOf(p, byId.get(id)?.world ?? 1).minReview
  let used = 0
  const reviews: string[] = []
  const due = Object.values(p.cards)
    .filter(c => byId.has(c.itemId) && c.due.getTime() <= p.now.getTime())
    .sort((a, b) => a.due.getTime() - b.due.getTime())
  for (const c of due) {
    const cost = reviewCost(c.itemId)
    if (used + cost > budget * reviewShare + EPS) break
    reviews.push(c.itemId)
    used += cost
  }
  const mistakes: string[] = []
  for (const m of [...p.mistakes].sort((a, b) => a.lastWrongAt.getTime() - b.lastWrongAt.getTime())) {
    if (mistakes.length >= MAX_MISTAKES) break
    if (!byId.has(m.itemId) || reviews.includes(m.itemId)) continue
    const cost = reviewCost(m.itemId)
    if (used + cost > budget + EPS) break
    mistakes.push(m.itemId)
    used += cost
  }
  const typeable = reviews.filter(id => canType(byId.get(id)!, p.cards[id]))
  return { reviews, mistakes, typeable, used, byId }
}

// One study session (several a day, with breaks): what is due right now — including items missed earlier today
// whose learning step has come round — then the day's planned new items not introduced yet, within sessionMinutes.
export function planSession(p: PlanInput, sessionMinutes: number, dayNew: string[]): Quest {
  const pending = dayNew.filter(id => !(id in p.cards))
  const { reviews, mistakes, typeable, used, byId } = reviewsAndMistakes(p, sessionMinutes, pending.length ? REVIEW_SHARE : 1)
  const newItems: string[] = []
  let total = used
  for (const id of pending) {
    const cost = infoOf(p, byId.get(id)?.world ?? 1).minNew
    if (total + cost > sessionMinutes + EPS) break
    newItems.push(id)
    total += cost
  }
  const day = planDay(p)
  return { reviews, mistakes, newItems, typeable, estMinutes: total, difficulty: day.difficulty, feasibility: day.feasibility, maintenance: day.maintenance }
}

export function planDay(p: PlanInput): Quest {
  const daysLeft = Math.max(1, daysBetween(p.today, p.targetDate))
  const maintenance = daysBetween(p.today, p.targetDate) < 0
  const level = p.level ?? 5
  const levelItems = p.items.filter(i => i.jlpt_level === level)
  const budget = p.quick ? QUICK_MINUTES : p.minutesPerDay
  const difficulty = difficultyOf(p.recentLogs)
  const { reviews, mistakes, typeable, used } = reviewsAndMistakes(p, budget, REVIEW_SHARE)

  // 3. New items, paced in minutes over the whole syllabus.
  const remaining = remainingByWorld(levelItems, id => id in p.cards, level === 5)
  const newItems: string[] = []
  let newMinutes = 0
  if (!p.quick && !maintenance) {
    const remainingNewMin = (p.worlds ?? WORLDS).reduce((s, w) => s + remaining.get(w.world)! * w.minNew, 0)
    const target = (remainingNewMin / daysLeft) * FACTOR[difficulty]
    for (const it of levelItems) {
      if (newMinutes >= target - EPS) break
      if (it.id in p.cards || !p.unlockedWorlds.includes(it.world)) continue
      const cost = infoOf(p, it.world).minNew
      if (used + newMinutes + cost > budget + EPS) break
      newItems.push(it.id)
      newMinutes += cost
    }
  }

  // 4. Feasibility of finishing the whole syllabus by the target date.
  const load = sum(skillMinutes(levelItems, id => id in p.cards, level === 5, p.worlds))
  const requiredPerDay = load / daysLeft
  const ok = maintenance || requiredPerDay <= p.minutesPerDay + EPS
  const feasibility = ok
    ? { ok, requiredPerDay }
    : { ok, requiredPerDay, suggestedDate: addDays(p.today, Math.ceil(load / p.minutesPerDay)) }

  return { reviews, mistakes, newItems, typeable, maintenance, estMinutes: used + newMinutes, difficulty, feasibility }
}
