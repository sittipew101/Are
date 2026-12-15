// Which characters the shipped font subsets must contain.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const HIDDEN = /[\s\p{Extended_Pictographic}‍️]/u // emoji come from the system emoji font

export const requiredChars = (texts: string[]) =>
  [...new Set(texts.join(''))].filter(c => !HIDDEN.test(c)).sort().join('')

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)).join('')

// Whole blocks for what users can type themselves (meaning fixes, own mnemonics, typed readings).
// A kanji typed by the user that no content uses falls back to the system font (mixed style, never tofu).
const BLOCKS = [
  range(0x20, 0x7e), // ASCII
  range(0x3000, 0x303f), // CJK punctuation
  range(0x3041, 0x309f), // hiragana
  range(0x30a0, 0x30ff), // katakana
  range(0xff01, 0xff5e), // full-width ASCII
  range(0x0e01, 0x0e5b), // Thai
].join('')

export const fontCharset = (required: string) => requiredChars([required, BLOCKS])

// Every text the app can show: content JSON, UI source, index.html.
export function appTexts(root: string): string[] {
  const files = [
    ...readdirSync(join(root, 'content')).filter(f => f.endsWith('.json')).map(f => join(root, 'content', f)),
    ...readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })
      .filter(f => /\.(tsx?|css)$/.test(f) && !/\.test\.tsx?$/.test(f)).map(f => join(root, 'src', f)),
    join(root, 'index.html'),
  ]
  return files.map(f => readFileSync(f, 'utf8'))
}
