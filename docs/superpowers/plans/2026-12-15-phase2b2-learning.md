# Phase 2b-2: Learning behaviour, production, listening, schedule

**Goal:** new items are taught, then retrieved twice before they enter long-term review. Every error teaches. Kanji and words are produced by typing, and kana and words are heard. The day runs as several short sessions toward a ready date, then switches to N5 maintenance with an offer to start N4.

**Spec:** docs/PEDAGOGY.md §2, §4–§7, §9–§10 items 3, 4, 6, 7, 8. User decisions of 2026-12-15:
- per-item unlock happens in Phase 3; worlds stay as the map
- 2b split
- Thai kana mnemonics are drafts, flagged unverified, and the user can replace them
- several sessions a day
- ready date vs exam date
- maintenance mode and N4 as data only
- the interval cap never reaches 0

## Global constraints
- Domain logic stays pure in `src/domain`; `src/data/repo.ts` remains the only DB access.
- Never break a saved profile: a Dexie schema bump keeps existing data, and new profile fields are optional with defaults.
- Every new component or screen gets tests, and coverage does not drop vs main.
- Thai UI. Mnemonics and meanings are drafts flagged unverified, and a user override always wins.

## Decisions (rulings; veto any of them in review)
1. **The first FSRS grade comes from the first retrieval.**
   - A `learn` exposure saves a log with `rating: null` and creates no card.
   - Card creation moves to the first graded answer (match pairs right after the teach card).
2. **Criterion: 2 correct answers in the session.**
   - `buildRounds` appends a **check** round, a speed round of the session's new items, at the end of the session, after the reviews.
   - The answer handler allows a second grade for items first graded in this session.
   - FSRS: Good, then Good on a new card graduates it to Review. A miss stays in (re)learning, due in 1–10 min, so it returns next session.
3. **Teach card** (the `learn` flashcard, enriched):
   - kana: Thai mnemonic, look-alike from the `confusable:` tag, audio.
   - words: example (already done), audio.
   - kanji: on/kun readings plus up to 3 N5 words containing it.
   - Mnemonics: `content/kana-mnemonics.json`, keyed by kana.
     - The 92 base gojūon (hiragana + katakana) are written by hand.
     - Dakuten, handakuten, yōon and extended kana are composed, e.g. "か + ゛ = เสียงก้อง".
   - Your own mnemonic is stored in Dexie table `mnemonics` (schema v2) and wins over the draft.
4. **Error feedback.**
   - Speed and check rounds: a wrong pick stops the timer. A panel shows the prompt with its reading, the right answer, the mnemonic or look-alike for kana, and plays audio, then waits for "ถัดไป".
   - Match pairs: a wrong pair flashes the correct partner of the tapped prompt and plays its audio.
5. **Type-the-reading** (`domain/reading.ts`, game `type`):
   - Only for kanji items and words with kanji whose card is in Review state.
   - Input is romaji or kana (IME). It is compared in hiragana with `reading` + `alt_readings`.
   - Long vowels must match literally (とおい: "tooi" is accepted, "toui" is not).
   - "kin'youbi" and "kinnyoubi" are accepted; "kinyoubi" is accepted with a hint.
   - A live kana preview shows katakana for katakana words.
6. **Listen-and-choose** (game `listen`): plays the audio, then you choose the kana (kana items) or the meaning (words). It runs only when a ja-JP voice is available (checked once with `voiceschanged`, 1 s timeout). Otherwise its rounds become speed rounds.
7. **Dates.**
   - `targetDate` is now shown as the **ready date**. `examDate?` is optional.
   - Cap date = exam date if it is still ahead, else ready date if it is still ahead, else none.
   - `maximum_interval = max(3, days left to cap)`: never below 3 days, so it never reaches 0 and never makes everything due daily. With no cap date, the FSRS default applies.
   - After the ready date: **maintenance** mode.
     - No new items are planned for that level, and no feasibility warning shows.
     - Home shows the maintenance banner, with "เริ่ม N4" only if N4 content exists.
8. **Levels as data.**
   - The profile gains `level` (default 5). The planner introduces new items only from `jlpt_level === level` and reviews every level.
   - The content index loads `content/vocab*.json` via `import.meta.glob`.
   - `content:build --level 4` reads the N4 list and writes `content/vocab-n4.json` with `th-drafts-n4.json`.
   - `WORLDS` estimates are per level, with N4 counts as rough placeholders.
9. **Sessions.**
   - The daily budget, `minutesPerDay` with options up to 300, is split into sessions of `sessionMinutes` (default 50; options 25/45/50/60).
   - The day's new items are fixed at the first plan of the day (frozen `day.newItems`).
   - Each session is planned when it starts: reviews due now (including learning-step returns), mistakes, then the next unintroduced new items from today's list, all sized to one session.
   - `finishSession` adds the session's real minutes, capped at 1.5× the session length.
   - Home shows "เซสชัน n · เรียนแล้ว X/Y นาที", a break hint after each session, and "วันนี้ครบแล้ว" when the minutes or the plan run out. The chest opens when the day's minutes are met.
   - The quick 5-minute session stays as it is.

## Tasks (TDD; one commit each)
1. Grading: learn gives no grade; check round; second grade for items graded this session (Decisions 1–2).
2. Teach card: mnemonics data, look-alikes, kanji readings and related words, own mnemonic (Dexie v2) (Decision 3).
3. Error feedback in speed, check and match (Decision 4).
4. Type-the-reading (Decision 5), with the edge-case tests from PEDAGOGY §10.6.
5. Listen-and-choose with voice check (Decision 6).
6. Ready date, exam date, interval cap, maintenance, levels as data (Decisions 7–8).
7. Sessions (Decision 9).

## Review focus
- A profile saved by the 2b-1 app opens without loss: no examDate, level or sessionMinutes, and Dexie v1 → v2.
- A session crossing midnight; a session abandoned mid-round, whose minutes still count.
- The cap is applied on the day of the ready date (0 days left gives the 3-day floor) and after it (no cap).
- Type-the-reading with IME composition: Enter during composition must not submit.
- An item graded Again in the check round must not be graded a third time in the same session.

## Review fixes and rulings
- **Fixed (Important):**
  - TypeReading keeps focus for the next word (keyed input, readOnly instead of disabled).
  - "nn" is accepted for every ん (honn, sennsei), and full-width romaji is accepted (NFKC).
  - Safari's IME-confirm Enter (keyCode 229) doesn't submit.
  - Listen rounds speak the reading (上 うえ, 一日 ついたち), not the spelling.
  - New-item rounds sit between the two halves of the reviews, so their match and check rounds are separated.
  - The シ/ツ mnemonics now describe the stroke layout correctly; エ, チ, わ and カ are reworded.
- **Fixed (Minor):**
  - "Every third typeable" now counts among typeable reviews.
  - A session fits what is left of the daily minutes.
  - Swiping the app away still counts the session (pagehide).
  - "Come back at" shows the date when it isn't today.
- **Ruling:** the focus and small-budget tests passed before their fixes (jsdom keeps focus on disabled inputs; a fresh profile has no reviews), so those two fixes are verified by reading, not by a failing test.
- **Deferred:**
  - placement due dates aren't capped by a ready date less than 7 days away
  - `relatedWords` will mix levels once N4 exists
  - a blank screen of up to 1 s while the voice check runs
