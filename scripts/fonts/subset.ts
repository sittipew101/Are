// Builds src/fonts/*.woff2: Noto Sans JP / Thai (OFL 1.1) cut down to the characters the app uses.
// Run after adding content or UI text: `npm run fonts` (downloads the full fonts into .cache/fonts once).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import subsetFont from 'subset-font'
import { appTexts, fontCharset, requiredChars } from './chars.ts'

const SRC = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
const FONTS = [
  { file: 'NotoSansJP[wght].ttf', dir: 'notosansjp', out: 'jp', weights: [400, 700] },
  { file: 'NotoSansThai[wdth,wght].ttf', dir: 'notosansthai', out: 'thai', weights: [400, 600] },
]

mkdirSync('.cache/fonts', { recursive: true })
mkdirSync('src/fonts', { recursive: true })
const chars = fontCharset(requiredChars(appTexts('.')))
for (const f of FONTS) {
  const cached = `.cache/fonts/${f.file}`
  if (!existsSync(cached)) {
    const res = await fetch(SRC + f.dir + '/' + encodeURIComponent(f.file).replace(/%2C/g, ','))
    if (!res.ok) throw new Error(`${res.status} ${f.file}`)
    writeFileSync(cached, Buffer.from(await res.arrayBuffer()))
  }
  const ttf = readFileSync(cached)
  for (const wght of f.weights) {
    const axes: Record<string, number> = f.file.includes('wdth') ? { wght, wdth: 100 } : { wght }
    const woff2 = await subsetFont(ttf, chars, { targetFormat: 'woff2', variationAxes: axes })
    writeFileSync(`src/fonts/${f.out}-${wght}.woff2`, woff2)
    console.log(`src/fonts/${f.out}-${wght}.woff2  ${(woff2.length / 1024).toFixed(0)} KB`)
  }
}
writeFileSync('src/fonts/chars.txt', chars)
writeFileSync('src/fonts/OFL.txt', await (await fetch(SRC + 'notosansjp/OFL.txt')).text())
console.log(`${[...chars].length} characters`)
