import type { ContentItem } from './types'

const WINDOW = 50
const MIN_ANSWERS = 20

// (A1) World n+1 unlocks when world n has ≥threshold of its items introduced AND
// accuracy over its last 50 answers ≥ threshold (min 20 answers). Not tied to FSRS stability.
// logs must be in chronological order.
export function unlockedWorlds(
  items: ContentItem[],
  cards: Record<string, unknown>,
  logs: { world: number; correct: boolean }[],
  threshold: number,
): number[] {
  const out = [1]
  let seen = false // leading worlds with no content (N4 has no kana world) don't gate the first real one
  for (let w = 1; w < 5; w++) {
    const own = items.filter(i => i.world === w)
    if (!own.length) { if (seen) break; out.push(w + 1); continue }
    seen = true
    const introduced = own.filter(i => i.id in cards).length / own.length
    const recent = logs.filter(l => l.world === w).slice(-WINDOW)
    const acc = recent.length >= MIN_ANSWERS ? recent.filter(l => l.correct).length / recent.length : 0
    if (introduced < threshold || acc < threshold) break
    out.push(w + 1)
  }
  return out
}
