# Phase 2a — Content pipeline Implementation Plan

**Goal:** N5 vocab + kanji content built by import scripts from open data, with natural Thai drafts, plus extended katakana and an in-app Sources screen.

**Architecture:** `scripts/import/fetch.ts` downloads sources into `.cache/content/` (gitignored); `scripts/import/n5.ts` (pure, tested) turns them into one `content/vocab.json` (words and kanji interleaved in syllabus order); `scripts/import/build.ts` is the thin CLI. Thai drafts live in `content/th-drafts.json` (hand-written, merged at build). Content is NOT wired into `allItems` until 2b (games must support it first).

**Spec:** docs/SPEC.md, docs/PLAN.md (Phase 2 approved 2026-12-15, split into 2a/2b/2c).

## Task 0 — license check (done, results)
| Source | Use | License | Obligation |
|---|---|---|---|
| Jonathan Waller N5 list (tanos.co.uk "Use my data!", via archive.org; site DNS down 2026-12-15) | which words are N5, short English gloss | CC BY ("use anything here however you like (commercial or non-commercial), but credit my site") | credit + link |
| stephenmk/yomitan-jlpt-vocab `original_data/n5.csv` | Waller list keyed by JMdict seq | CC BY-SA 4.0 (LICENSE.txt) | attribution, share-alike |
| JMdict + KANJIDIC2 via scriptin/jmdict-simplified 3.6.2+20261208010459 | readings, glosses, part of speech, kanji on/kun, old JLPT 4 kanji (103) | CC BY-SA 4.0 (EDRDG) | acknowledge on an in-app "Sources" screen (not only launch screen), link licence, regular update procedure, English glosses only |
| Tatoeba/Tanaka examples (inside jmdict-examples-eng) | one example sentence per word | CC BY 2.0 FR default, per-sentence | keep sentence id, link to tatoeba.org/sentences/<id> (shows author) |

Generated `vocab.json` is CC BY-SA 4.0. Update procedure: `npm run content:fetch && npm run content:build` picks up the latest jmdict-simplified release.

## Decisions
- Ids: vocab `v-<jmdict_seq>`, kanji `kj-<char>`, extended kana `kx-fa` etc.
- Order: words interleaved by part of speech (noun, noun, verb, adjective, other), each bucket by number of Tatoeba examples in JMdict (frequency proxy; jmdict-simplified has no nf ranks; count alone front-loaded polysemous verbs like かける/取る); each kanji right after the first word that uses it; unused kanji at the end by KANJIDIC frequency.
- `japanese` = Waller kanji form or kana; `reading` = kana; `alt_readings` = other JMdict kana that apply (no sk/ik/ok/rk, no katakana variants of hiragana words); words of one JMdict entry listed twice (九 きゅう/く) merge into one item; `meaning_en` = Waller gloss.
- Kanji: `kanji_readings {on (katakana), kun (hiragana, okurigana after '.')}`, `alt_readings` = on (hiragana) + kun stems; `reading` = reading of the N5 word written with just that kanji (本 → ほん), else first on reading.
- Thai drafts: natural learner Thai, `th_unverified: true`; build fails if any item lacks a draft.
- Extended katakana (11, tag `extended`, ids `kx-*`): ファ フィ フェ フォ ティ ディ ウィ ウェ シェ ジェ チェ (N5 uses ティ フィ フォ). ウォ left out: romaji "wo" clashes with ヲ in match pairs. Placement gains a 7th group.
- Sources screen reachable from Settings; tested with Testing Library + jsdom.

## Tasks
1. `n5.ts` pure functions + tests (`n5.test.ts`): `parseCsv`, `vocabItem`, `kanjiItem`, `pickExample`, `syllabusOrder`, `primaryKanjiReadings`, `applyDrafts`.
2. `fetch.ts`, `build.ts`, npm scripts; generate JSON; content tests (counts, unique ids, required fields, drafts cover every item).
3. Thai drafts for all items.
4. Extended katakana in `build-kana.ts` + test; syllabus estimate for world 2 = real count.
5. Sources screen + Settings link + component tests; README licenses.

## Review fixes (whole-branch review, 2026-12-15)
- Standard spellings over the list's search-only/rare/uncommon ones (明い → 明るい, とり肉 → 鶏肉, 終る → 終わる); never full-width digit forms.
- `fixRows`: これ/それ/あれ/あの pointed at interjection entries → pronoun entries; 何 なん + なに and 私 わたし + わたくし merged into one card each; glosses 半分 "half", 一日 "one day, all day".
- Reading overrides learners expect: 四 よん, 七 なな, 何 なに, 私 わたし, 毎月 まいつき, 毎年 まいとし. Katakana words accept katakana readings only.
- Kana-only homographs get their kanji (いる / 要る).
- Examples: prefer the sense matching the list gloss, then sentences using only N5 kanji, then shortest (かける now gets a phone sentence).
- Kanji main reading: solo word → okurigana word (聞く → き) → compound kun prefix (子供 → こ) → first on.
- Placement text counts its questions (28); Sources screen credits yomitan-jlpt-vocab.

Rulings (deferred, cost if wrong in brackets):
- Kanji `alt_readings` keep every KANJIDIC reading (上 accepts しゃん): lenient only [a wrong typed answer could pass for a rare reading].
- `parseCsv` does not handle quoted newlines; the source has none [a future CSV change breaks rows loudly via missing JMdict entries].
- ヂ "ji (di)" and ディ "di" can be choices together in a speed round; texts differ [mild confusion].
- World 1 grows 208 → 219: someone with all old kana introduced sits at 95% [no effect until world 2 is wired in 2b].

## Notes for 2b
- Homographs 一日 (いちにち / ついたち) and 方 (かた / ほう): meaning games must show the reading; type-the-reading accepts the reading of any item with the same `japanese`.
- Examples have no reading (no furigana data) and only 74 of 633 use N5 kanji only: show them with the English line, or skip furigana-dependent display.
- Example UI must link `source: tatoeba:<id>` to https://tatoeba.org/sentences/<id>.
- Onboarding's placement samples `allItems`: restrict it to kana when vocab joins `allItems`.
