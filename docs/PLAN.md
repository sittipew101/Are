# N5 Quest — Approved Design

Spec: [SPEC.md](SPEC.md). Approved 2026-12-15 with the amendments marked **(A1–A7)**.

## Stack
Vite + React + TypeScript + Tailwind (v4) + Dexie (+ dexie-react-hooks) + ts-fsrs + vite-plugin-pwa.
Vitest + fake-indexeddb for tests. Fonts self-hosted via @fontsource (Noto Sans JP, Noto Sans Thai) so they work offline.
Why not Next.js: no server, no SEO, all data is client-side IndexedDB; a static export only adds routing/service-worker friction.

## Folder structure
```
content/            generated JSON (kana.json in P1; vocab/kanji/… from import scripts later)
scripts/            build-kana.ts (P1); import/jmdict.ts, tatoeba.ts, kanjivg.ts, n5list.ts (P2+)
src/
  domain/           pure TS — all logic + Vitest tests; no React, no Dexie
    types.ts  dates.ts  syllabus.ts  srs.ts  grading.ts  planner.ts
    unlock.ts  mistakes.ts  progress.ts  match.ts  session.ts
  data/             db.ts (Dexie schema), repo.ts (only place that touches the DB — future Supabase seam)
  content/          index.ts (loads content JSON)
  audio/speak.ts    item.audio file if present, else speechSynthesis ja-JP
  games/            Flashcard, MatchPairs, SpeedRound — props: items + onAnswer
  screens/          Onboarding, Home, Session, Settings
  ui/               JpText (furigana/romaji toggles), small shared bits
  i18n/th.ts        Thai UI strings
```

## Data model
Content (static JSON):
```ts
ContentItem {
  id; type: 'kana'|'vocab'|'kanji'|'grammar'|'passage'|'dialogue'; world: 1..5;
  japanese; reading; romaji; meaning_en; meaning_th?; th_unverified?: boolean;   // (A4)
  tags: string[]; jlpt_level: 5; examples?: {ja; reading; en; th?; source}[]; audio?: string;
}
```
User data (Dexie `n5quest`):

| table | key | fields |
|---|---|---|
| profile | 'me' | targetDate (= ready date), examDate?, level? (5), sessionMinutes? (50), minutesPerDay, startLevel, settings {furigana, romaji, unlockThreshold 0.8, mistakeClearN 3}, xp, streak, longestStreak, freezes, lastActiveDay |
| cards | itemId | ts-fsrs Card + introducedAt |
| logs | ++id | itemId, world, correct, rating, ms, game, at, day |
| mistakes | itemId | wrongCount, correctSinceWrong, tags, lastWrongAt |
| days | day 'YYYY-MM-DD' | xp, answers, correct, sessions, minutes, quest (frozen day plan), questDone, chestOpened |
| meaningFixes | itemId | meaning_th, at  (A4) |
| mnemonics (v2) | itemId | text, at: your own mnemonic, wins over the draft |

## Rules
- **Mastered** = FSRS state Review and stability ≥ 7 days. Used for stats and the future Readiness Score only. (A1, A5)
- **World unlock (A1)** = ≥ 80% of the current world's items introduced AND accuracy on that world's last 50 answers ≥ 80% (min 20 answers). Threshold configurable. Never depends on FSRS stability.
- **Local time (A2)**: every day key, "today", streak and day difference uses the device's local timezone (`getFullYear/getMonth/getDate`), never `toISOString()`/UTC. Tested under `TZ=Asia/Bangkok`.
- **Implicit grading (A3)**: non-flashcard games grade wrong → Again, correct fast → Good, correct slow → Hard; never Easy. Match pairs: the last remaining pair (solvable by elimination) is not counted as a review unless an earlier wrong attempt involved it. Only the first graded answer per item per session updates FSRS; later answers only give XP / feed the Mistake Bank. Since 2b-2: a learn exposure is never graded (FSRS starts at the first retrieval), and the session's new items get a second grade in the untimed check round.
- **Thai meanings (A4)**: vocab/kanji content will ship with AI-drafted `meaning_th` flagged `th_unverified: true`. Cards showing a meaning have a "report wrong meaning" button that lets the user type the correct Thai meaning; stored in `meaningFixes` and shown instead of the draft.

## Quest generator
`planDay(input) → Quest` (pure):
1. Budget = minutesPerDay (quick session: 5, no new items).
2. Reviews: due cards, most overdue first, using at most 70% of the budget; the rest stay due (catch-up spreads over following days).
3. Mistakes: up to 5 Mistake Bank items not already in the reviews.
4. New items: paced in minutes against the **whole N5 syllabus** (estimated counts for unbuilt worlds in `syllabus.ts`): `targetNewMinutes = remaining new-item minutes ÷ days left`, × difficulty factor, capped by the budget left. Items come in syllabus order from unlocked worlds.
5. Difficulty: accuracy of the last 50 answers (≥ 10 needed): < 70% → ×0.7 new and easier games; > 90% → ×1.2.
6. Feasibility: `remaining load = Σ unintroduced (minNew + 6 × minReview)`; required/day = load ÷ days left. If > minutesPerDay → warning + suggested date = today + ⌈load ÷ minutesPerDay⌉ days.

## Since 2b-2 (PEDAGOGY.md)
- **Sessions**: the day plan (`planDay`) is frozen per day and fixes the day's new items; each session is planned when it starts (`planSession`: due now, incl. items missed earlier today, then the day's new items) within `sessionMinutes`. The day is done at `minutesPerDay` studied (a session counts at most 1.5× its length) or when every planned item was answered.
- **Dates**: intervals are capped by the exam date while ahead, else the ready date while ahead, never below 3 days; after both, no cap. Past the ready date = maintenance (no new items, no warning) with an offer to start the next level when its content exists.
- **Levels as data**: `content:build --level N` writes `content/vocab-n4.json`; the app loads every `content/vocab*.json`; new items come from `profile.level`, reviews cover every level.
- **Games**: teach card (mnemonic, look-alike, kanji readings, example), feedback on every error, type-the-reading (Review-state kanji/words, every third typeable review), listen-and-choose (when a ja-JP voice exists, every fourth review chunk).

## Phases
- **P1**: onboarding (+ kana placement), quest generator, FSRS, kana world (flashcards, match pairs, speed round), Mistake Bank, XP/level/combo/streak/freeze/chest, report-meaning button, PWA.
- **P2**: vocab + kanji world (import scripts, AI Thai drafts), type-the-reading, listen-and-choose, stats dashboard.
- **P3**: grammar world, sentence ordering, particle fill-in, weak-spot detection.
- **P4**: reading, listening, Boss mock tests, Readiness Score.
- Later: handwriting, shadowing, story mode, AI tutor.

## Phase 1 decisions (made during the build)
- Today's quest is planned once per local day and frozen; extra practice goes through the quick session.
- A session's answers all belong to the day it started (a session crossing midnight stays on one day).
- The quest is done only when every quest item was actually answered (a timed-out speed round leaves items open).
- Streak updates on every saved answer, so closing the app mid-session still counts the day.
- Placement: 4 items × 7 kana groups (since 2a: + extended katakana); ≥75% in a group marks the whole group *introduced* (not mastered) with a first review spread over the next 7 days.
- Learn exposures ("got it" on new items) and placement answers don't count toward difficulty or unlock accuracy.
- Onboarding pre-selects the smallest minutes/day that makes the chosen date feasible; smaller options are labelled.
- A failed IndexedDB write shows a Thai toast and the game does not advance.
- Match pairs: pairs match by answer text (あ/ア share "a"); a wrong attempt is charged to the Japanese (prompt) tile.

## Phase 2 backlog (known minor issues from Phase 1)
- ~~Speed-round distractors come from all kana~~ done in 2c: same script and group.
- `changePlan` races the Home refetch: old quest counts show until Home remounts.
- ~~"Continue quest" shows the whole day's minutes~~ obsolete since 2b-2: each session shows its own estimate.
- ~~A quick session with nothing due opens an empty results screen~~ done in 2c: the button is disabled.
- ~~Home can flash `todo === 0`~~ done in 2c: quest, next-due and day record are set together.
- ~~Home's "today" refreshes on focus/visibility only~~ done in 2c: it also checks once a minute.
- ~~The phone back button leaves the app~~ done in 2c: a screen stack with history entries.
- ~~Extended katakana~~ done in 2a (11 items; ウォ left out, its romaji clashes with ヲ).
- ~~Japanese font chunks cached on first use~~ done in 2b-1: fonts subset to the app's characters and precached.
- Difficulty/unlock read only the latest 500 answers (`LOG_WINDOW`): switch to per-world indexed queries if needed.
- PWA install not yet tested on a real phone.

## Licenses
JMdict CC BY-SA 4.0 (share-alike on generated vocab JSON) · Tatoeba CC BY 2.0 FR (credit sentence IDs) · KanjiVG CC BY-SA 3.0 · N5 list: to verify before use (no official list since 2010).
