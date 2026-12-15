import { daysBetween } from './dates'

export const comboMultiplier = (combo: number) => 1 + Math.min(Math.floor(combo / 5), 4) * 0.25
// Wrong answers still earn a little: never punish.
export const xpForAnswer = (correct: boolean, combo: number) => (correct ? Math.round(10 * comboMultiplier(combo)) : 2)

// Level L starts at 50·L·(L−1) xp: 0, 100, 300, 600, …
export const xpForLevel = (level: number) => 50 * level * (level - 1)
export const levelFromXp = (xp: number) => Math.floor((1 + Math.sqrt(1 + (8 * xp) / 100)) / 2)

export interface StreakState { streak: number; longestStreak: number; freezes: number; lastActiveDay: string | null }
export const MAX_FREEZES = 2

export function updateStreak(s: StreakState, today: string): StreakState {
  if (s.lastActiveDay === today) return s
  const missed = s.lastActiveDay ? daysBetween(s.lastActiveDay, today) - 1 : Infinity
  let { freezes } = s
  let streak = 1
  if (missed === 0) streak = s.streak + 1
  else if (missed <= freezes) { freezes -= missed; streak = s.streak + 1 }
  if (streak > 1 && streak % 7 === 0) freezes = Math.min(MAX_FREEZES, freezes + 1)
  return { streak, longestStreak: Math.max(s.longestStreak, streak), freezes, lastActiveDay: today }
}

// Streak to show before today's activity: 0 if freezes can no longer save it.
export function displayStreak(s: StreakState, today: string): number {
  if (!s.lastActiveDay) return 0
  return daysBetween(s.lastActiveDay, today) - 1 <= s.freezes ? s.streak : 0
}

export function openChest(rand: () => number, freezes: number): { xp: number; freeze: boolean } {
  if (rand() < 0.1 && freezes < MAX_FREEZES) return { xp: 0, freeze: true }
  return { xp: 20 + Math.floor(rand() * 31), freeze: false }
}
