import type { ContentItem } from './types'

const MARK: Record<string, string> = { '゙': '゛ (เสียงก้อง)', '゚': '゜ (เสียง p)' }

// Thai memory hint for a kana (PEDAGOGY §4): hand-written for the basic kana, composed for the rest.
export function mnemonicOf(item: ContentItem, drafts: Record<string, string>): string | undefined {
  if (item.type !== 'kana') return undefined
  if (drafts[item.japanese]) return drafts[item.japanese]
  const chars = [...item.japanese]
  if (chars.length === 2) return `${chars[0]} + ${chars[1]} ตัวเล็ก → อ่านควบเป็นเสียงเดียว ${item.romaji}`
  const [base, mark] = [...item.japanese.normalize('NFD')]
  return mark && MARK[mark] ? `${base} + ${MARK[mark]} → ${item.romaji}` : undefined
}

// The other kana of each 'confusable:a/b' pair tagged on this item.
export function lookAlike(item: ContentItem, kana: ContentItem[]): ContentItem[] {
  const others = item.tags.filter(t => t.startsWith('confusable:')).flatMap(t => t.slice(11).split('/')).filter(c => c !== item.japanese)
  return others.map(c => kana.find(k => k.japanese === c)).filter((k): k is ContentItem => !!k)
}

// Up to 3 N5 words written with this kanji, shortest first (stable on syllabus order).
export const relatedWords = (kanji: ContentItem, items: ContentItem[], n = 3) =>
  items.filter(i => i.type === 'vocab' && i.japanese.includes(kanji.japanese))
    .map((w, k) => ({ w, k })).sort((a, b) => a.w.japanese.length - b.w.japanese.length || a.k - b.k).slice(0, n).map(x => x.w)
