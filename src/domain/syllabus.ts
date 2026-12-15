import type { ContentItem } from './types'

export interface WorldInfo { world: number; name: string; minNew: number; minReview: number; estimatedCount: number }

// Minutes per item are estimates; estimatedCount is used until a world's content exists,
// so the planner paces against the WHOLE N5 syllabus from day one.
export const WORLDS: WorldInfo[] = [
  { world: 1, name: 'คานะ', minNew: 0.5, minReview: 0.15, estimatedCount: 219 },
  { world: 2, name: 'คำศัพท์ + คันจิ', minNew: 1, minReview: 0.25, estimatedCount: 770 },
  { world: 3, name: 'ไวยากรณ์', minNew: 3, minReview: 0.5, estimatedCount: 80 },
  { world: 4, name: 'การอ่าน', minNew: 5, minReview: 2, estimatedCount: 40 },
  { world: 5, name: 'การฟัง', minNew: 4, minReview: 1.5, estimatedCount: 40 },
]

// Expected future reviews per introduced item, for load/feasibility estimates.
export const REVIEWS_PER_ITEM = 6

export const worldInfo = (w: number) => WORLDS[w - 1]

// Unintroduced count per world: real content if present, else the N5 estimate (estimates = false for other levels).
export function remainingByWorld(items: ContentItem[], introduced: (id: string) => boolean, estimates = true): Map<number, number> {
  const out = new Map<number, number>()
  for (const w of WORLDS) {
    const own = items.filter(i => i.world === w.world)
    out.set(w.world, own.length ? own.filter(i => !introduced(i.id)).length : estimates ? w.estimatedCount : 0)
  }
  return out
}
