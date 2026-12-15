# Phase 2c: stats, an honest time budget, backlog

**Goal:** show progress and how much time is really needed, per skill, and clear the cheap backlog items.
**Spec:** docs/PEDAGOGY.md §0 and "2c"; the user's decision: "the daily plan budgets time across skills (~150 h vs the app's ~65 h)".

## Global constraints
- No Claude in git history. Merge only after the branch CI is green.
- Every new screen and domain function gets tests; coverage must not drop vs main.

## Task 1: skill hours and calibrated minutes (domain)
- `syllabus.ts`: `WorldInfo.hours`, the study-hour budget per skill:
  - kana 15, vocab+kanji 60, grammar 35, reading 20, listening 20
  - total 150 (the old Level 4 spec)
- `calibrate.ts`: `calibrate(logs: {world; ms; game}[], worlds = WORLDS): WorldInfo[]`. For each world with at least 30 graded answers:
  - minReview = median answer time × 1.5 (feedback, reading the card)
  - minNew = 3 × minReview + 0.25 (teach card plus two retrievals)
  - other worlds keep their defaults
- `planner.ts`: the remaining load per world is max(item load, hours × the share of the world not yet introduced). `PlanInput.worlds?` is calibrated and used for costs and feasibility. `requiredMinutesPerDay` takes `worlds`.
- Tests:
  - the floor dominates for a fresh profile (~150 h total)
  - calibration ignores worlds with fewer than 30 answers and 'learn' logs
  - median, not mean, so one 10-minute pause doesn't skew it

## Task 2: Stats screen
- `stats.ts`:
  - `skillBudget(...)`: per world, hours left, minutes/day, and `inApp` (the app has content for it)
  - `studyDays(days, today, n = 14)`: minutes per day, filling days with no study as 0
  - `accuracy(logs)`
- `Stats.tsx`, from Home (📊):
  - hours studied and left
  - minutes/day per skill, with skills not in the app yet marked "นอกแอป (เฟส 3–4)"
  - a 14-day minutes bar chart with a hover/aria label per bar
  - 7-day accuracy
  - per-world introduced/mastered

## Task 3: backlog
- Speed distractors come from the same script and group (basic/dakuten/combo) when there are at least 4; otherwise from the same type.
- Quick session is disabled when nothing is due.
- Home shows nothing in the quest card until the quest loads (no `todo === 0` flash).
- Home's `today` also checks once a minute (a tab left open overnight).
- Phone back: a non-home screen pushes a history entry; back returns to the previous screen instead of leaving the app.
- CI: deploy waits for the test job.

## Deferred
- changePlan refetch race
- LOG_WINDOW
- PWA install on a real phone
- "Continue quest" minutes, now obsolete: Home shows the session estimate

## Review fixes and rulings
- **Fixed (Critical):**
  - The Session pool cache was keyed by type only, so the first kana's group leaked to every other kana. It is now keyed by type and group.
  - Calibration counted match answers (logged as ms 0), which could make the median 0 and the review cost 0. It now uses only answers with a time.
- **Fixed (Important):**
  - Leaving a session by the phone's back button now saves it: the session finishes on unmount. A finish with nothing answered no longer blocks a later finish.
  - A double tap on back goes back only once.
  - A double tap on quick session opens only one session.
  - Each stack entry has its own key, so a new screen never reuses the old one's state.
  - Stats is level-aware, as the planner is.
- **Ruling (Important 6):** existing users will now see the "not enough time" warning. This is intended: the user decided the plan budgets ~150 h across skills. The warning now says the figure includes grammar, reading and listening.
- **Verified by reading only:**
  - the pool cache key
  - the unmount finish, because there is no Session screen test
  - the stats level test, which wasn't run red
- **Deferred minors:**
  - History entries left over after a reset
  - Forward also pops a screen
  - Stats calibrates from all logs, the planner from the last 500
  - "Hours left" counts only items not yet introduced
  - The quick button doesn't re-enable when a learning card falls due while Home stays open
