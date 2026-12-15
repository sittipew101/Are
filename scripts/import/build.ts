// .cache/content/* + Thai drafts → content/vocab*.json (world 2, words and kanji in syllabus order), one file per JLPT level.
// Usage: node scripts/import/build.ts [--level 5|4] [--allow-missing]   (missing Thai drafts fail the build otherwise)
// A new level is new data only: add its list to fetch.ts and a row to LEVELS; the app loads every content/vocab*.json.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import kuromoji from 'kuromoji'
import { addRuby } from './furigana.ts'
import { applyDrafts, exampleCount, fixRows, groupRows, kanjiItem, parseCsv, primaryKanjiReadings, syllabusOrder, vocabItems, type JmWord, type KdChar } from './n5.ts'

const DIR = '.cache/content'
// kanjidic: old JLPT levels (4 ≈ N5, 3 ≈ N4, approximate). earlier: files of easier levels, whose words are skipped here.
const LEVELS: Record<number, { csv: string; kanjiJlpt: number; out: string; drafts: string; earlier: string[] }> = {
  5: { csv: 'n5.csv', kanjiJlpt: 4, out: 'content/vocab.json', drafts: 'content/th-drafts.json', earlier: [] },
  4: { csv: 'n4.csv', kanjiJlpt: 3, out: 'content/vocab-n4.json', drafts: 'content/th-drafts-n4.json', earlier: ['content/vocab.json'] },
}
const argAt = process.argv.indexOf('--level')
const LEVEL = argAt > 0 ? Number(process.argv[argAt + 1]) : 5
const conf = LEVELS[LEVEL]
if (!conf) throw new Error(`no LEVELS entry for --level ${LEVEL}`)
const known = new Set(conf.earlier.flatMap(f => (JSON.parse(readFileSync(f, 'utf8')) as { id: string }[]).map(i => i.id)))
const json = (prefix: string) => JSON.parse(readFileSync(`${DIR}/${readdirSync(DIR).find(f => f.startsWith(prefix) && f.endsWith('.json'))}`, 'utf8'))

const groups = groupRows(fixRows(parseCsv(readFileSync(`${DIR}/${conf.csv}`, 'utf8')))).filter(g => !known.has(`v-${g.seq}`))
const jm = new Map<string, JmWord>((json('jmdict-examples-eng').words as JmWord[]).map(w => [w.id, w]))
const kanjiChars = (json('kanjidic2-en').characters as KdChar[]).filter(c => c.misc.jlptLevel === conf.kanjiJlpt)
const kanji = kanjiChars.map(c => ({ item: kanjiItem(c), frequency: c.misc.frequency ?? 9999 }))
const entries = groups.map(group => {
  const word = jm.get(group.seq)
  if (!word) throw new Error(`JMdict entry ${group.seq} (${group.kana[0]}) not found`)
  return { group, word }
})
const words = vocabItems(entries, new Set(kanjiChars.map(c => c.literal))).map((item, n) => ({ item, examples: exampleCount(entries[n].word) }))

const draftsFile = conf.drafts
const drafts = existsSync(draftsFile) ? JSON.parse(readFileSync(draftsFile, 'utf8')) : {}
const { items: drafted, missing } = applyDrafts(primaryKanjiReadings(syllabusOrder(words, kanji)), drafts)
// Furigana at build time only (kuromoji + IPADIC); the app never tokenizes.
const tokenizer = await new Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>>((ok, fail) =>
  kuromoji.builder({ dicPath: 'node_modules/kuromoji/dict' }).build((err, t) => (err ? fail(err) : ok(t))))
const items = addRuby(drafted, text => tokenizer.tokenize(text)).map(i => ({ ...i, jlpt_level: LEVEL }))
const release = existsSync(`${DIR}/release.txt`) ? readFileSync(`${DIR}/release.txt`, 'utf8').trim() : 'unknown'

writeFileSync(conf.out, JSON.stringify(items, null, 1) + '\n')
// shortcut: SOURCES.md describes N5 only; extend its text when N4 content is added.
if (LEVEL === 5) writeFileSync('content/SOURCES.md', `# content/vocab.json sources

Built by \`scripts/import/build.ts\` from jmdict-simplified ${release}. Licensed CC BY-SA 4.0.

- N5 word list: Jonathan Waller, https://www.tanos.co.uk/jlpt/ (CC BY), via stephenmk/yomitan-jlpt-vocab (CC BY-SA 4.0)
- Readings, glosses, kanji readings: JMdict and KANJIDIC2, Electronic Dictionary Research and Development Group, https://www.edrdg.org/edrdg/licence.html (CC BY-SA 4.0)
- Example sentences: Tatoeba (Tanaka Corpus), https://tatoeba.org (CC BY 2.0 FR); \`source: tatoeba:<id>\` links to https://tatoeba.org/sentences/<id>
- Thai meanings: drafts written for this project, flagged \`th_unverified\`
- Furigana: generated at build time with kuromoji (Apache-2.0) and IPADIC; the taught word always uses its own reading
`)
console.log(`wrote ${items.length} items (${words.length} words, ${kanji.length} kanji); ${missing.length} without Thai draft`)
if (missing.length && !process.argv.includes('--allow-missing')) { console.error('missing drafts:', missing.slice(0, 20).join(' ')); process.exit(1) }
