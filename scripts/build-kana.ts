// Builds content/kana.json (hiragana + katakana: basic, dakuten, yoon = 104 each; + extended katakana for loanwords).
import { writeFileSync } from 'node:fs'

type Row = [row: string, kana: string, romaji: string[]]
const BASIC: Row[] = [
  ['a', 'あいうえお', ['a', 'i', 'u', 'e', 'o']],
  ['k', 'かきくけこ', ['ka', 'ki', 'ku', 'ke', 'ko']],
  ['s', 'さしすせそ', ['sa', 'shi', 'su', 'se', 'so']],
  ['t', 'たちつてと', ['ta', 'chi', 'tsu', 'te', 'to']],
  ['n', 'なにぬねの', ['na', 'ni', 'nu', 'ne', 'no']],
  ['h', 'はひふへほ', ['ha', 'hi', 'fu', 'he', 'ho']],
  ['m', 'まみむめも', ['ma', 'mi', 'mu', 'me', 'mo']],
  ['y', 'やゆよ', ['ya', 'yu', 'yo']],
  ['r', 'らりるれろ', ['ra', 'ri', 'ru', 're', 'ro']],
  ['w', 'わを', ['wa', 'wo']],
  ['nn', 'ん', ['n']],
]
const DAKUTEN: Row[] = [
  ['g', 'がぎぐげご', ['ga', 'gi', 'gu', 'ge', 'go']],
  ['z', 'ざじずぜぞ', ['za', 'ji', 'zu', 'ze', 'zo']],
  ['d', 'だぢづでど', ['da', 'ji (di)', 'zu (du)', 'de', 'do']],
  ['b', 'ばびぶべぼ', ['ba', 'bi', 'bu', 'be', 'bo']],
  ['p', 'ぱぴぷぺぽ', ['pa', 'pi', 'pu', 'pe', 'po']],
]
const YOON_BASE: [string, string][] = [
  ['き', 'k'], ['し', 'sh'], ['ち', 'ch'], ['に', 'n'], ['ひ', 'h'], ['み', 'm'],
  ['り', 'r'], ['ぎ', 'g'], ['じ', 'j'], ['び', 'b'], ['ぴ', 'p'],
]
// Pairs learners confuse; tagged on both members (hiragana and katakana).
const CONFUSABLE = ['ぬ/め', 'れ/わ', 'ね/れ', 'さ/ち', 'は/ほ', 'る/ろ', 'き/さ', 'ソ/ン', 'シ/ツ', 'ク/ケ', 'ウ/ワ', 'ノ/メ', 'ナ/メ']

const toKata = (s: string) => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60))
const idOf = (romaji: string) => romaji.split(' ')[0] + (romaji.includes('(') ? '2' : '')

function rows(): { kana: string; romaji: string; tags: string[] }[] {
  const out: { kana: string; romaji: string; tags: string[] }[] = []
  for (const [group, list] of [['basic', BASIC], ['dakuten', DAKUTEN]] as const)
    for (const [row, kana, romaji] of list)
      [...kana].forEach((k, i) => out.push({ kana: k, romaji: romaji[i], tags: [group, `row-${row}`] }))
  for (const [base, c] of YOON_BASE)
    ([['ゃ', 'a'], ['ゅ', 'u'], ['ょ', 'o']] as const).forEach(([small, v]) =>
      out.push({ kana: base + small, romaji: (c.length === 1 && 'kgnhmrbp'.includes(c) ? c + 'y' : c) + v, tags: ['yoon', `row-${c}`] }))
  return out
}

const items = (['hiragana', 'katakana'] as const).flatMap(script =>
  rows().map(r => {
    const japanese = script === 'hiragana' ? r.kana : toKata(r.kana)
    const conf = CONFUSABLE.filter(p => p.split('/').includes(japanese)).map(p => `confusable:${p}`)
    return {
      id: `${script[0]}-${idOf(r.romaji)}`,
      type: 'kana', world: 1, japanese, reading: japanese, romaji: r.romaji,
      meaning_en: '', tags: [script, ...r.tags, ...conf], jlpt_level: 5,
    }
  }),
)

// Loanword katakana (N5 uses ティ フィ フォ). ウォ is left out: its romaji "wo" would clash with ヲ in match pairs.
const EXTENDED: [string, string][] = [
  ['ファ', 'fa'], ['フィ', 'fi'], ['フェ', 'fe'], ['フォ', 'fo'], ['ティ', 'ti'], ['ディ', 'di'],
  ['ウィ', 'wi'], ['ウェ', 'we'], ['シェ', 'she'], ['ジェ', 'je'], ['チェ', 'che'],
]
items.push(...EXTENDED.map(([japanese, romaji]) => ({
  id: `kx-${romaji}`, type: 'kana', world: 1, japanese, reading: japanese, romaji,
  meaning_en: '', tags: ['katakana', 'extended', `row-${romaji[0]}`], jlpt_level: 5,
})))

writeFileSync(new URL('../content/kana.json', import.meta.url), JSON.stringify(items, null, 1) + '\n')
console.log(`wrote ${items.length} kana`)
