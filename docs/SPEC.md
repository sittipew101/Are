# Project: N5 Quest — a gamified JLPT N5 study web app

## Context
I'm a Thai computer engineering student learning Japanese from zero, aiming to be ready
for JLPT N5. I want a game-like web app that takes me from kana → vocab → grammar →
reading → listening, with daily quests that adapt to my deadline. Explanations/UI text
should be in Thai; Japanese content shown with furigana/romaji toggles.

Before writing code: read this whole spec, propose the folder structure, data model,
and a phased plan, then wait for my approval. Build Phase 1 first and make it usable
end-to-end before moving on.

## Tech stack
- React + TypeScript + Vite (or Next.js static export if you think it's better — justify)
- Tailwind CSS
- IndexedDB via Dexie.js for all user data (local-only, no backend for now)
- ts-fsrs for spaced repetition scheduling
- PWA (installable, works offline on phone)
- Audio: Web Speech API (ja-JP) as fallback; structure code so pre-generated audio files
  (e.g. VOICEVOX) can replace it later
- Keep a clean data/service layer so a backend (e.g. Supabase) can be added later

## Core systems

### 1. Onboarding
- Ask: target "ready date", minutes available per day, current level
- Optional placement test to skip known content (kana, basic vocab)

### 2. Quest generator (the heart of the app)
- Daily quest = (SRS reviews due today) + (new items to learn today)
- New items per day = remaining unmastered content units / days left, capped by the
  user's daily minutes (estimate minutes per item type)
- Difficulty adapts to performance (accuracy over recent sessions), quantity adapts to
  time left
- Feasibility check: if required load exceeds available time, warn clearly and suggest
  a new target date instead of silently overloading
- Catch-up: if days are missed, redistribute backlog over remaining days, never dump it
  all into one day
- Quick 5-minute session option

### 3. Progression (worlds)
1. Kana (hiragana, katakana)
2. Vocabulary + ~100 N5 kanji
3. Grammar (~80 N5 patterns)
4. Reading (short passages)
5. Listening (short dialogues)
- Unlock next world when mastery of current world reaches a threshold (configurable, e.g. 80%)
- Weekly "Boss": timed mock test split into 3 JLPT sections
  (文字・語彙 / 文法・読解 / 聴解)

### 4. Mini-games (each must be a reusable component fed by content data)
- Flashcards (SRS-graded: Again / Hard / Good / Easy)
- Match pairs (kana ↔ romaji, word ↔ meaning)
- Type the reading (with IME-free kana input or romaji→kana conversion, e.g. wanakana)
- Sentence ordering (arrange word tiles)
- Particle fill-in (は/が/を/に/で …)
- Listen and choose
- Read passage and answer
- Speed round (timed)

### 5. Learning-effectiveness features
- Mistake Bank: every wrong answer is stored and re-injected into upcoming quests until
  answered correctly N times
- Weak-spot detection: track error tags (e.g. "particle は/が", "katakana ソ/ン") and
  generate targeted quests
- Readiness Score: estimated pass likelihood per JLPT section, with a warning if any
  section is below its minimum
- Exam-mode timers

### 6. Game layer
- XP, levels, daily streak with streak freeze, combo multiplier, daily chest
- NO hearts/lives — never punish wrong answers by blocking play
- Stats dashboard: activity heatmap, items mastered, review forecast

## Content
- Do NOT hand-write large content sets. Create import scripts that build JSON content
  files from open data: JMdict (vocab), Tatoeba (example sentences), KanjiVG (stroke
  order), and a community N5 vocab/kanji/grammar list
- Check each dataset's license and note it in README
- Content schema must support: id, type, japanese, reading, meaning_th, meaning_en,
  tags, jlpt_level, example sentences, audio ref
- For Phase 1, ship complete kana data (can be hand-made) so the app is usable immediately
- Thai meanings: if no Thai source exists, store English and leave meaning_th for later
  filling; flag this to me

## Phases
- Phase 1 (MVP): onboarding, quest generator, FSRS, kana world with flashcards + match +
  speed round, Mistake Bank, streak/XP, PWA
- Phase 2: vocab + kanji world, type-the-reading, listen-and-choose, stats dashboard
- Phase 3: grammar world, sentence ordering, particle fill-in, weak-spot detection
- Phase 4: reading, listening, Boss mock tests, Readiness Score
- Later (don't build yet): handwriting input, shadowing, story mode, AI tutor

## Quality
- Unit tests for quest generator and scheduling logic (Vitest)
- Mobile-first, works well on a phone screen
- Japanese font that renders kana/kanji clearly (e.g. Noto Sans JP)
- Keep components small; content and game logic separated from UI
- After each phase: summarize what was built, how to run it, and what's next
