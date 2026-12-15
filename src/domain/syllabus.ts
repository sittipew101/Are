import type { ContentItem } from './types'

export interface WorldInfo { world: number; name: string; minNew: number; minReview: number; estimatedCount: number; hours: number }

// Minutes per item are estimates; estimatedCount is used until a world's content exists,
// so the planner paces against the WHOLE N5 syllabus from day one.
export const WORLDS: WorldInfo[] = [
// hours: the study-hour budget per skill; they add up to the old Level 4 spec's ~150 h (PEDAGOGY §0). The split is our estimate.
  { world: 1, name: 'คานะ', minNew: 0.5, minReview: 0.15, estimatedCount: 219, hours: 15 },
  { world: 2, name: 'คำศัพท์ + คันจิ', minNew: 1, minReview: 0.25, estimatedCount: 770, hours: 60 },
  { world: 3, name: 'ไวยากรณ์', minNew: 3, minReview: 0.5, estimatedCount: 80, hours: 35 },
  { world: 4, name: 'การอ่าน', minNew: 5, minReview: 2, estimatedCount: 40, hours: 20 },
  { world: 5, name: 'การฟัง', minNew: 4, minReview: 1.5, estimatedCount: 40, hours: 20 },
]

// Expected future reviews per introduced item, for load/feasibility estimates.
export const REVIEWS_PER_ITEM = 6

export const worldInfo = (w: number) => WORLDS[w - 1]

// Minutes still needed per skill: the larger of the item estimate (teach + reviews) and the skill's hour budget
// times the share not yet introduced. The hours cover what the items leave out (grammar study, reading, listening).
// shortcut: the hour budget is N5's; other levels use only the item estimate until they get their own hours.
export function skillMinutes(items: ContentItem[], introduced: (id: string) => boolean, estimates = true, worlds = WORLDS): Map<number, number> {
  const out = new Map<number, number>()
  for (const w of worlds) {
    const own = items.filter(i => i.world === w.world)
    const total = own.length || (estimates ? w.estimatedCount : 0)
    const left = own.length ? own.filter(i => !introduced(i.id)).length : total
    const byItems = left * (w.minNew + REVIEWS_PER_ITEM * w.minReview)
    out.set(w.world, total && estimates ? Math.max(byItems, (w.hours * 60 * left) / total) : byItems)
  }
  return out
}

// Unintroduced count per world: real content if present, else the N5 estimate (estimates = false for other levels).
export function remainingByWorld(items: ContentItem[], introduced: (id: string) => boolean, estimates = true): Map<number, number> {
  const out = new Map<number, number>()
  for (const w of WORLDS) {
    const own = items.filter(i => i.world === w.world)
    out.set(w.world, own.length ? own.filter(i => !introduced(i.id)).length : estimates ? w.estimatedCount : 0)
  }
  return out
}
