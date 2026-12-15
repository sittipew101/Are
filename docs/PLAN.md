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
| profile | 'me' | targetDate, minutesPerDay, startLevel, settings {furigana, romaji, unlockThreshold 0.8, mistakeClearN 3}, xp, streak, longestStreak, freezes, lastActiveDay |
| cards | itemId | ts-fsrs Card + introducedAt |
| logs | ++id | itemId, world, correct, rating, ms, game, at, day |
| mistakes | itemId | wrongCount, correctSinceWrong, tags, lastWrongAt |
| days | day 'YYYY-MM-DD' | xp, answers, correct, sessions, questDone, chestOpened |
| meaningFixes | itemId | meaning_th, at  (A4) |

## Rules
- **Mastered** = FSRS state Review and stability ≥ 7 days. Used for stats and the future Readiness Score only. (A1, A5)
- **World unlock (A1)** = ≥ 80% of the current world's items introduced AND accuracy on that world's last 50 answers ≥ 80% (min 20 answers). Threshold configurable. Never depends on FSRS stability.
- **Local time (A2)**: every day key, "today", streak and day difference uses the device's local timezone (`getFullYear/getMonth/getDate`), never `toISOString()`/UTC. Tested under `TZ=Asia/Bangkok`.
- **Implicit grading (A3)**: non-flashcard games grade wrong → Again, correct fast → Good, correct slow → Hard; never Easy. Match pairs: the last remaining pair (solvable by elimination) is not counted as a review unless an earlier wrong attempt involved it. Only the first graded answer per item per session updates FSRS; later answers only give XP / feed the Mistake Bank.
- **Thai meanings (A4)**: vocab/kanji content will ship with AI-drafted `meaning_th` flagged `th_unverified: true`. Cards showing a meaning have a "report wrong meaning" button that lets the user type the correct Thai meaning; stored in `meaningFixes` and shown instead of the draft.

## Quest generator
`planDay(input) → Quest` (pure):
1. Budget = minutesPerDay (quick session: 5, no new items).
2. Reviews: due cards, most overdue first, using at most 70% of the budget; the rest stay due (catch-up spreads over following days).
3. Mistakes: up to 5 Mistake Bank items not already in the reviews.
4. New items: paced in minutes against the **whole N5 syllabus** (estimated counts for unbuilt worlds in `syllabus.ts`): `targetNewMinutes = remaining new-item minutes ÷ days left`, × difficulty factor, capped by the budget left. Items come in syllabus order from unlocked worlds.
5. Difficulty: accuracy of the last 50 answers (≥ 10 needed): < 70% → ×0.7 new and easier games; > 90% → ×1.2.
6. Feasibility: `remaining load = Σ unintroduced (minNew + 6 × minReview)`; required/day = load ÷ days left. If > minutesPerDay → warning + suggested date = today + ⌈load ÷ minutesPerDay⌉ days.

## Phases
- **P1**: onboarding (+ kana placement), quest generator, FSRS, kana world (flashcards, match pairs, speed round), Mistake Bank, XP/level/combo/streak/freeze/chest, report-meaning button, PWA.
- **P2**: vocab + kanji world (import scripts, AI Thai drafts), type-the-reading, listen-and-choose, stats dashboard.
- **P3**: grammar world, sentence ordering, particle fill-in, weak-spot detection.
- **P4**: reading, listening, Boss mock tests, Readiness Score.
- Later: handwriting, shadowing, story mode, AI tutor.

## Licenses
JMdict CC BY-SA 4.0 (share-alike on generated vocab JSON) · Tatoeba CC BY 2.0 FR (credit sentence IDs) · KanjiVG CC BY-SA 3.0 · N5 list: to verify before use (no official list since 2010).
