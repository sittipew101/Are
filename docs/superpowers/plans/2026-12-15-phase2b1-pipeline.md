# Phase 2b-1 — Furigana, fonts, World 2 in the games

**Goal:** every Japanese string can show per-kanji furigana (generated at build time), the app ships only the font glyphs it uses, and vocab/kanji play in the existing games.

**Spec:** docs/SPEC.md, docs/PLAN.md, docs/PEDAGOGY.md §10 items 1, 2, 5 (approved 2026-12-15; 2b split into 2b-1 / 2b-2).

## Decisions
- **Furigana** (`scripts/import/furigana.ts`, pure + tested): `align(surface, reading)` splits a word into kanji runs and kana and matches the kana against the reading, giving `[text, reading?][]` segments. If the match fails, the whole word gets one ruby. At build time, kuromoji (Apache-2.0) + IPADIC tokenizes each example and aligns each token. A run with exactly the same text as one of the item's own runs takes the item's reading, so the taught word is never misread (九時 stays くじ, because its run is 九時 and not 九). Words get `ruby` too. Nothing runs at runtime.
- **Fonts** (`scripts/fonts/subset.ts`): download Noto Sans JP and Noto Sans Thai (OFL 1.1, variable TTF from google/fonts) into `.cache/fonts/`. `subset-font` makes `src/fonts/{jp-400,jp-700,thai-400,thai-600}.woff2`, containing:
  - every character in `content/*.json` and `src/**`
  - ASCII
  - the full Hiragana, Katakana and CJK punctuation blocks (user-typed text, fixes, own mnemonics)
  - the full Thai block

  The generated files are committed, so CI needs no network. `src/fonts/chars.txt` lists the covered characters, and a test fails when a content or UI character is missing (`requiredChars` is pure and tested). `@font-face` lives in `index.css`; `@fontsource` is removed. woff2 files are precached and the runtime font cache rule goes.
- **World 2 in the games** (`src/domain/prompt.ts`, pure + tested):
  - `answerOf(item, fixes)`: kana → romaji; word/kanji → your fix, else the Thai draft, else English.
  - `promptOf(item, homographs)`: 一日 / 方 become `一日（ついたち）`.
  - `choicePool(items, item, fixes)`: answers from the same item type.
  - MatchPairs and SpeedRound take these instead of romaji; Session loads meaning fixes once.
  - The flashcard scales word size by length and shows the example (furigana, English, Tatoeba link) on reveal.
  - Placement samples kana only.
  - `allItems` = kana + vocab.json. The world gate (A1) still applies until Phase 3.

## Where your intensive-schedule changes go
| Change | Where |
|---|---|
| 4–6 sessions/day with breaks; FSRS learning steps bring items back across sessions the same day | **2b-2** (with the teach step: the frozen daily quest becomes a day budget split into sessions) |
| Ready date ≠ optional exam date; cap = exam date if set, else ready date; cap ≥ 1 day; maintenance mode after the ready date; offer N4 | **2b-2** (item 8), tests: cap never 0, never "everything due daily" |
| Syllabus and content pipeline keyed by JLPT level so N4 is only new data (`content/n4/…`, `--level 4`) | **2b-2** (pipeline parameter + content index by level) |
| Your own mnemonics stored locally, overriding the draft | **2b-2** (same pattern as meaning fixes) |
| Daily plan budgets time across skills; ~150 h vs the app's ~65 h; show what the rest should be | **2c** (with recalibration from logged answer times) |

## Tasks
1. Furigana: `align` + tests (okurigana, compounds, katakana, digits, failure fallback); kuromoji in `build.ts`; content tests (segments rejoin the original text, readings are kana, the target word uses the item's reading).
2. Fonts: `requiredChars` + tests, subset script, `@font-face`, PWA precache, coverage test; credit OFL on the Sources screen.
3. `prompt.ts` + tests; content index; games, Session and Onboarding wiring; component tests for Flashcard (word + example + homograph), MatchPairs and SpeedRound with vocab answers.

## Review fixes and rulings
- **Fixed (review, Important):** kuromoji split counter words (一人 → いち・にん, 二十日, 五日, 二十歳) and the old run-equality override forced 来ます → くます. Known words now replace whole-word spans (not inside a longer kanji run); every known multi-character word is applied (homographs excluded), and the taught word is applied last so it wins. Conjugated forms are left to kuromoji. The content test checks every known word in every example reads as itself.
- **Fixed (minor):** meaning fixes load once per session, falling back to none on error (no blank screen, no mid-round reshuffle); long Thai choices fit; `lang` on Japanese tiles and English example lines; Sources credits IPADIC and links Noto.
- **Ruling:** word 前 and kanji 前 never share a match board (`buildRounds(…, spellingOf)`); the duplicate stays on the flashcards. Cost if wrong: one fewer item per match board for kanji whose word was in the same batch.
- **Ruling:** onboarding's minutes/day now counts world 2 too: it is the honest estimate for the whole N5 syllabus (see PEDAGOGY §0).
- **Deferred:** no type badge between word 前 and kanji 前 on flashcards (2b-2 teach step shows kanji readings); woff2 glyph coverage is checked via chars.txt, not by parsing the fonts.
