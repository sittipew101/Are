import { addDays, daysBetween } from './dates'
import { skillMinutes, WORLDS } from './syllabus'
import type { ContentItem } from './types'

export interface SkillBudget { world: number; name: string; hoursLeft: number; perDay: number; inApp: boolean }

// Hours left per skill and minutes per day to finish it by the target date. inApp: the app has content for it yet.
// estimates: N5 only (the hour budgets and estimated counts are N5's), as in the planner.
export function skillBudget(items: ContentItem[], introduced: (id: string) => boolean, today: string, targetDate: string, worlds = WORLDS, estimates = true): SkillBudget[] {
  const left = skillMinutes(items, introduced, estimates, worlds)
  const days = Math.max(1, daysBetween(today, targetDate))
  return worlds.map(w => ({
    world: w.world, name: w.name, hoursLeft: left.get(w.world)! / 60, perDay: left.get(w.world)! / days,
    inApp: items.some(i => i.world === w.world),
  }))
}

// Minutes studied on each of the last n days, oldest first; days without study are 0.
export function studyDays(days: { day: string; minutes?: number }[], today: string, n = 14) {
  const by = new Map(days.map(d => [d.day, d.minutes ?? 0]))
  return Array.from({ length: n }, (_, i) => addDays(today, i - n + 1)).map(day => ({ day, minutes: by.get(day) ?? 0 }))
}

export const accuracy = (logs: { correct: boolean }[]) => (logs.length ? logs.filter(l => l.correct).length / logs.length : null)
