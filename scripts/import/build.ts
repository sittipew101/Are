// .cache/content/* + content/th-drafts.json → content/vocab.json (world 2, words and kanji in syllabus order).
// Usage: node scripts/import/build.ts [--allow-missing]   (missing Thai drafts fail the build otherwise)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import kuromoji from 'kuromoji'
import { addRuby } from './furigana.ts'
import { applyDrafts, exampleCount, fixRows, groupRows, kanjiItem, parseCsv, primaryKanjiReadings, syllabusOrder, vocabItems, type JmWord, type KdChar } from './n5.ts'

const DIR = '.cache/content'
const json = (prefix: string) => JSON.parse(readFileSync(`${DIR}/${readdirSync(DIR).find(f => f.startsWith(prefix) && f.endsWith('.json'))}`, 'utf8'))

const groups = groupRows(fixRows(parseCsv(readFileSync(`${DIR}/n5.csv`, 'utf8'))))
const jm = new Map<string, JmWord>((json('jmdict-examples-eng').words as JmWord[]).map(w => [w.id, w]))
const kanjiChars = (json('kanjidic2-en').characters as KdChar[]).filter(c => c.misc.jlptLevel === 4)
const kanji = kanjiChars.map(c => ({ item: kanjiItem(c), frequency: c.misc.frequency ?? 9999 }))
const entries = groups.map(group => {
  const word = jm.get(group.seq)
  if (!word) throw new Error(`JMdict entry ${group.seq} (${group.kana[0]}) not found`)
  return { group, word }
})
const words = vocabItems(entries, new Set(kanjiChars.map(c => c.literal))).map((item, n) => ({ item, examples: exampleCount(entries[n].word) }))

const draftsFile = 'content/th-drafts.json'
const drafts = existsSync(draftsFile) ? JSON.parse(readFileSync(draftsFile, 'utf8')) : {}
const { items: drafted, missing } = applyDrafts(primaryKanjiReadings(syllabusOrder(words, kanji)), drafts)
// Furigana at build time only (kuromoji + IPADIC); the app never tokenizes.
const tokenizer = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((ok, fail) =>
  kuromoji.builder({ dicPath: 'node_modules/kuromoji/dict' }).build((err, t) => (err ? fail(err) : ok(t))))
const items = addRuby(drafted, text => tokenizer.tokenize(text))
const release = existsSync(`${DIR}/release.txt`) ? readFileSync(`${DIR}/release.txt`, 'utf8').trim() : 'unknown'

writeFileSync('content/vocab.json', JSON.stringify(items, null, 1) + '\n')
writeFileSync('content/SOURCES.md', `# content/vocab.json sources

Built by \`scripts/import/build.ts\` from jmdict-simplified ${release}. Licensed CC BY-SA 4.0.

- N5 word list: Jonathan Waller, https://www.tanos.co.uk/jlpt/ (CC BY), via stephenmk/yomitan-jlpt-vocab (CC BY-SA 4.0)
- Readings, glosses, kanji readings: JMdict and KANJIDIC2, Electronic Dictionary Research and Development Group, https://www.edrdg.org/edrdg/licence.html (CC BY-SA 4.0)
- Example sentences: Tatoeba (Tanaka Corpus), https://tatoeba.org (CC BY 2.0 FR); \`source: tatoeba:<id>\` links to https://tatoeba.org/sentences/<id>
- Thai meanings: drafts written for this project, flagged \`th_unverified\`
- Furigana: generated at build time with kuromoji (Apache-2.0) and IPADIC; the taught word always uses its own reading
`)
console.log(`wrote ${items.length} items (${words.length} words, ${kanji.length} kanji); ${missing.length} without Thai draft`)
if (missing.length && !process.argv.includes('--allow-missing')) { console.error('missing drafts:', missing.slice(0, 20).join(' ')); process.exit(1) }
