import { shuffle } from './match'
import type { ContentItem } from './types'

const PASS = 0.75

export const groupOf = (i: ContentItem) => `${i.tags[0]}/${i.tags[1]}` // e.g. 'hiragana/basic'

export function samplePlacement(items: ContentItem[], perGroup: number, rand: () => number): string[] {
  const groups = new Map<string, ContentItem[]>()
  for (const i of items) groups.set(groupOf(i), [...(groups.get(groupOf(i)) ?? []), i])
  return [...groups.values()].flatMap(g => shuffle(g, rand).slice(0, perGroup).map(i => i.id))
}

// Passed group → all its items known except ones answered wrong. Failed group → only its correct items.
export function knownItems(items: ContentItem[], results: { itemId: string; correct: boolean }[]): string[] {
  const byId = new Map(items.map(i => [i.id, i]))
  const wrong = new Set(results.filter(r => !r.correct).map(r => r.itemId))
  const known = new Set(results.filter(r => r.correct).map(r => r.itemId))
  const tally = new Map<string, [number, number]>()
  for (const r of results) {
    const g = groupOf(byId.get(r.itemId)!)
    const [c, n] = tally.get(g) ?? [0, 0]
    tally.set(g, [c + (r.correct ? 1 : 0), n + 1])
  }
  for (const [g, [c, n]] of tally)
    if (c / n >= PASS) items.filter(i => groupOf(i) === g && !wrong.has(i.id)).forEach(i => known.add(i.id))
  return [...known]
}

export const placementSize = (items: ContentItem[], perGroup: number) => samplePlacement(items, perGroup, () => 0).length
