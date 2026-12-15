import { describe, it, expect } from 'vitest'
import kana from '../../content/kana.json'
import type { ContentItem } from './types'
import { samplePlacement, placementSize, knownItems, groupOf } from './placement'

const items = kana as ContentItem[]

describe('placement', () => {
  it('samples 4 items from each of the 7 kana groups (incl. extended katakana)', () => {
    const s = samplePlacement(items, 4, Math.random)
    expect(s).toHaveLength(28)
    const groups = new Set(s.map(id => groupOf(items.find(i => i.id === id)!)))
    expect(groups.size).toBe(7)
  })
  it('a group with ≥75% correct marks the whole group known, except items answered wrong', () => {
    const hb = items.filter(i => groupOf(i) === 'hiragana/basic')
    const results = [
      ...hb.slice(0, 3).map(i => ({ itemId: i.id, correct: true })),
      { itemId: hb[3].id, correct: false },
    ]
    const known = knownItems(items, results)
    expect(known).toHaveLength(hb.length - 1)
    expect(known).not.toContain(hb[3].id)
  })
  it('a failed group marks only its correct items known', () => {
    const kb = items.filter(i => groupOf(i) === 'katakana/basic')
    const results = kb.slice(0, 4).map((i, n) => ({ itemId: i.id, correct: n < 2 }))
    expect(knownItems(items, results).sort()).toEqual([kb[0].id, kb[1].id].sort())
  })
})

describe('placementSize', () => {
  it('counts the questions the test will ask', () => {
    expect(placementSize(items, 4)).toBe(samplePlacement(items, 4, Math.random).length)
  })
})
