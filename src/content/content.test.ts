import { describe, it, expect } from 'vitest'
import kana from '../../content/kana.json'
import type { ContentItem } from '../domain/types'

const items = kana as ContentItem[]

describe('kana content', () => {
  it('has 104 hiragana and 104 katakana', () => {
    expect(items.filter(i => i.tags.includes('hiragana'))).toHaveLength(104)
    expect(items.filter(i => i.tags.includes('katakana'))).toHaveLength(104)
  })
  it('has unique ids and romaji on every item', () => {
    expect(new Set(items.map(i => i.id)).size).toBe(items.length)
    expect(items.every(i => i.romaji && i.japanese && i.world === 1 && i.type === 'kana')).toBe(true)
  })
  it('tags known confusable pairs', () => {
    const so = items.find(i => i.japanese === 'ソ')!
    expect(so.tags).toContain('confusable:ソ/ン')
  })
})
