# N5 Quest — Learning design

Evidence for each design choice, an audit of the app as of Phase 2a, and the changes this implies for Phases 2b–4.
Written 2026-12-15. References are at the end; the two marked † could not be checked against the original paper and should be verified before being cited elsewhere.

## 0. The goal in numbers

The old JLPT Level 4 (≈ today's N5) was specified as roughly **100 kanji, 800 words and about 150 hours of study** (Japan Foundation test content specifications, pre-2010). Our content is the same order of magnitude: 219 kana, 665 words, 103 kanji, about 80 grammar patterns, plus reading and listening.

- **N5 in one month ≈ 5 hours a day.** At 30 minutes a day it is about 10 months. The app's feasibility check already warns when the target is unrealistic. But its per-item minute estimates (`syllabus.ts`) add up to only ≈ 65 hours, so they are probably optimistic: they leave out the teach step and listening practice.
- **Change:** recalibrate the estimates from real answer times in the logs (2c).
- **Horizon:** a one-month exam horizon also changes scheduling (§1).

## 1. Spacing

**Evidence:**
- Distributed practice beats massed practice for verbal material (Cepeda et al., 2006, meta-analysis of 317 experiments).
- The best gap between sessions grows with how long you must remember. For a test 1–2 months away the best gap is roughly 10–20% of that interval (Cepeda et al., 2008).
- What matters most is the absolute spacing; whether intervals expand or stay equal makes little difference (Karpicke & Bauernschmidt, 2011).
- FSRS models each item's memory and schedules reviews at a target recall probability (Ye, Su & Cao, 2022).

**Audit:**
- ✅ FSRS schedules every introduced item.
- ✅ Missed days are spread over the following days instead of being dumped on one day.
- ❌ FSRS is unaware of the exam date. With the default settings, intervals soon pass 30 days, so an item seen on day 10 may not come back before the exam.

**Proposal:**
- Set FSRS `maximum_interval` to the days left until the target date, and recompute it daily. This follows the ridgeline result: with a 30-day horizon, gaps of a few days are close to optimal.
- In the last 3 days before the target date, every introduced item is due once ("final pass").

## 2. Retrieval practice

**Evidence:**
- Testing produces better long-term retention than restudying (Roediger & Karpicke, 2006; Rowland, 2014, meta-analysis g ≈ 0.50).
- In vocabulary learning, repeated retrieval drove retention, while repeated study added almost nothing (Karpicke & Roediger, 2008).
- **Successive relearning** works best: retrieve to a criterion in the first session, then relearn in later sessions. A criterion of about 3 correct recalls, followed by relearning, gave durable learning at low cost (Rawson & Dunlosky, 2011).
- Dunlosky et al. (2013) rate practice testing and distributed practice the two highest-utility techniques.

**Audit:**
- ✅ Every game is a retrieval task.
- ✅ No hearts, so retrieval stays low-stakes.
- ❌ **A new item's first FSRS grade comes from passive exposure.** The learn card has a single "จำแล้ว" button, which grades Good. The match round that follows is the first real retrieval, but it does not count: only the first answer per item per session updates FSRS. So an item enters the long-term schedule without one verified recall.
- ❌ A new item is retrieved at most once in its first session (in match pairs, where the last pair can be solved by elimination).

**Proposal:**
- The first FSRS grade comes from the **first retrieval**, never from exposure.
- In its first session, each new item is retrieved until it has been answered correctly **twice**, with other items in between (short-term spacing).
- Only then is it handed to FSRS. That is the successive-relearning criterion, scaled down to fit a daily quest.

## 3. Interleaving

**Evidence:**
- Mixing categories helps learners tell them apart (Kornell & Bjork, 2008).
- A meta-analysis found the benefit depends on how similar the items are. It was clear for similar visual categories, but **interleaving was not beneficial, or even harmful, for word lists** (Brunmair & Richter, 2019).

**Audit:**
- ✅ Daily quests mix reviews from different groups.
- ✅ Kana confusable pairs are tagged.
- ❌ Speed-round distractors come from all kana instead of from the confusable partner (backlog).

**Proposal:**
- Interleave where items are confusable: kana pairs (ぬ/め, ソ/ン), look-alike kanji, and particles in Phase 3.
- Introduce new vocabulary in small coherent sets and do not interleave word lists for its own sake.
- Use confusable partners as distractors in kana and kanji choices.

## 4. Mnemonics and dual coding

**Evidence:**
- Verbal plus visual codes recall better than either alone (Paivio, 1986; Clark & Paivio, 1991).
- The keyword method sped up vocabulary learning (Atkinson & Raugh, 1975).
- Picture mnemonics for kana and kanji improved initial learning in classroom studies (Quackenbush & Ohso, 1983 †; Lu et al., 1999 †).
- **Caveat:** Dunlosky et al. (2013) rate keyword mnemonics as **low utility**, because the benefit can fade faster than rote learning over long delays. Mnemonics help **encoding**; they don't replace spaced retrieval.
- Hearing a word while learning its form uses the phonological loop, which is central to learning new words (Baddeley, Gathercole & Papagno, 1998).

**Audit:**
- ✅ Audio plays on the learn card.
- ❌ No mnemonic, no image, no example sentence, and no contrast with a confusable partner on first sight.

**Proposal: a teach step (§7), with a Thai mnemonic for every kana.**
- Mnemonics are a scaffold shown on first sight and after a wrong answer; they are not shown on every review.
- Kanji mnemonics (component stories) are postponed: they are costly to write well and the evidence is weaker.
- For kanji, the teach step shows the kanji inside N5 words you already know.

## 5. Recognition and production

**Evidence:**
- Practice transfers mainly to the direction practised. Receptive learning (L2 → meaning) builds receptive knowledge and productive learning builds productive knowledge (Webb, 2009; Mondria & Wiersma, 2004).
- Productive learning is harder and slower (Nation, 2013).
- Transfer-appropriate processing: practise in the form the test will use (Morris, Bransford & Franks, 1977).

**What N5 tests:** almost entirely recognition (multiple choice). However, the 文字・語彙 section tests **kanji readings** (漢字読み) and **choosing the right spelling** (表記).

**Audit:**
- ✅ Recognition is covered: flashcards, match pairs, speed round.
- ❌ There is no production task.
- ❌ Nothing tests reading a kanji word or choosing its spelling, as the exam does.

**Proposal:**
- Recognition first.
- **Type-the-reading** (2b) for kanji words and kanji, matching 漢字読み. Romaji is converted to kana as you type, which also trains kana production.
- A **choose-the-spelling** game (hiragana → which kanji, matching 表記) in Phase 3.
- Production games are only used for an item once FSRS has it in the Review state, so learners aren't asked to produce what they can't yet recognize.

## 6. Feedback

**Evidence:**
- After a wrong answer, showing the correct answer is what makes retrieval practice work. Without feedback, errors persist (Pashler et al., 2005).
- Feedback also helps correct answers given with low confidence (Butler, Karpicke & Roediger, 2008).
- Errors followed by correction are not harmful and can help (Kornell, Hays & Bjork, 2009; Metcalfe, 2017).
- Feedback works best when it is about the task and says what was right (Hattie & Timperley, 2007).

**Audit:**
- ✅ The speed round shows the right answer after a wrong one.
- ✅ The Mistake Bank re-tests errors until they are answered correctly N times.
- ✅ No punishment.
- ❌ In match pairs, a wrong pair only shakes; the learner never sees what that tile was.
- ❌ Flashcard self-grading has no checking at all.
- ❌ No audio or mnemonic on errors.

**Proposal:** every wrong answer shows the correct answer, plays its audio, and for kana shows its mnemonic and confusable partner. Match pairs briefly reveal the correct partner of a wrongly chosen tile.

## 7. How a new item should be taught (replaces "การ์ด + จำแล้ว")

The flow is **Teach → check soon → check again later in the session → hand to FSRS.**

**1. Teach card** (no grading). Audio plays automatically and can be replayed.

| Item type | What the teach card shows |
|---|---|
| Kana | Big glyph, romaji, Thai mnemonic. If the kana has a confusable partner, both are shown side by side with what tells them apart. |
| Word | Word with furigana, Thai meaning (the English line stays available), and one example sentence with furigana, its English translation and the Tatoeba link. Known kanji in the word are shown as chips. |
| Kanji | Kanji, Thai meaning, main reading plus other readings, and 1–2 N5 words that use it, words you already know first. |

**2. Quick check** after 2–3 other teach cards: a 2–4 option recognition question. **This is the first FSRS grade.**

**3. Second check** later in the same session, in a different format. Kana: listen and choose. Words: meaning ↔ word.

**4. Wrong answer:** show the teach card content again (§6) and re-queue the item. Criterion: 2 correct checks in the session (§2).

## 8. Sequential worlds or interleaved skills?

**Evidence:**
- Nation's **four strands** (2007): a course should balance meaning-focused input, meaning-focused output, language-focused learning and fluency from the start.
- Words are only usable once they meet grammar.
- Learning kana inside real words gives transfer-appropriate practice (§5).

**The current rule:** World 2 opens only after ≥ 80% of World 1 is introduced and accuracy is ≥ 80% (your amendment A1). With a one-month horizon, that holds grammar back until about week 3.

**Proposal: unlock by prerequisites per item, not per world.** This changes A1, so it needs your approval.
- **Words:** available once the kana they use are introduced. Hiragana-only words can start in week 1; katakana words wait for katakana.
- **Grammar patterns:** available once their example words are introduced. The core patterns (です, は, の, か, ます-form) start in week 1 using known words.
- **Reading and listening items:** available once their words and grammar are introduced.
- **Worlds stay** as a progress display and for stats. A1's accuracy rule becomes a **pacing brake**: when recent accuracy on introduced items falls below 80%, the planner introduces fewer new items (it already does this through difficulty).

**Cost:** a planner change and data on each item's prerequisites. Kana prerequisites can be computed automatically from `reading`; grammar data must provide its word list.

## 9. Listening (聴解)

**What the exam has:** four task types — 課題理解 (task-based), ポイント理解 (key points), 発話表現 (choose what to say), 即時応答 (quick response).

**Evidence:** listening is decoding sound to words plus building meaning. Beginners fail mostly at decoding: recognizing words they "know" in print but not by ear (Field, 2008). Practice should train word recognition in speech before task strategies (Vandergrift & Goh, 2012).

**Proposal:**
- **From day 1:** every teach card and every wrong answer plays audio. Listen-and-choose in 2b: hear a word, pick its meaning.
- **2b:** check that a ja-JP voice exists. If not, the game is skipped with a Thai notice; play is never blocked.
- **Phase 4 audio:** generate sentence and dialogue audio at build time (VOICEVOX; check the per-voice credit terms first), so quality doesn't depend on the phone's voice.
- **Phase 4 items:** dialogues modelled on the four task types. Transcript with furigana shown after answering, 0.8× playback option, and a short "listen and type the word" production task.
- **Pitch accent** is not tested at N5. We don't teach it.

## 10. Proposed changes to the plan

### 2b (this branch) — revised
1. **Build-time furigana for examples** (kuromoji + IPADIC, never at runtime). Each example gets `ruby` segments. Where the example contains the target word, our reading is used for it, so kuromoji's misreadings can't affect the word being taught. Credit kuromoji and IPADIC on the Sources screen.
2. **Font subsetting.** Build one woff2 per weight that contains only the characters used in content and UI, and precache it. A CI test fails if a content or UI character is missing from the subset.
3. **Teach step** (§7) with **Thai kana mnemonics** (219, written for this project, flagged unverified, fixable like meanings). The first FSRS grade comes from the first check. Criterion of 2 correct answers in the session.
4. **Feedback on errors** (§6) in all games, including revealing the correct partner in match pairs.
5. **World 2 in the games:**
   - Flashcards, match (word ↔ Thai meaning) and speed round work with words and kanji.
   - Homographs 一日 and 方 show their reading in meaning games.
   - Placement samples kana only.
6. **Type-the-reading** (wanakana), for kanji words and kanji, only for cards in the Review state. Accepts the main and alternate readings, plus the readings of any item with the same spelling. Edge cases covered by tests:
   - long vowels: the answer must use the reading's actual kana. とおい accepts "tooi" but not "toui"; こうこう accepts "koukou" but not "kookoo".
   - small っ: "kitte" → きって is accepted; "kite" (きて) is not.
   - ん before a vowel or y: "kin'youbi" and "kinnyoubi" → きんようび are accepted. "kinyoubi" converts to きにょうび; since the romaji is ambiguous, it is accepted too, with a hint that n' or nn writes ん (the mistake is a typing one, not a knowledge one).
   - several valid readings: 四 accepts よん and し; 一日 accepts いちにち and ついたち.
   - katakana words: typing produces katakana
7. **Listen-and-choose**, with the voice check.
8. **FSRS horizon:** `maximum_interval` = days left until the target date, plus the final pass in the last 3 days.

**PR size:** 2b grows from 3 items to 8. If you prefer, split it:
- **2b-1:** 1, 2, 5 (pipeline and wiring)
- **2b-2:** 3, 4, 6, 7, 8 (learning behaviour)

### 2c — stats + backlog, plus:
- Recalibrate the minutes-per-item estimates from logged answer times (§0).
- Show a "time needed per day" figure that is honest about the 150-hour scale.

### Phase 3 — grammar, *interleaved from week 1* (needs approval of §8)
- Prerequisite-based unlocking replaces the world gate.
- Grammar patterns use only known words.
- Games: sentence ordering, particle fill-in (with confusable particles interleaved, §3), choose-the-spelling (表記).
- Weak-spot detection uses error tags.

### Phase 4 — reading, listening, Boss, Readiness
- Build-time TTS audio, and dialogues in the four 聴解 task types (§9).
- Boss mock tests follow the exam's section timing.
- Readiness Score per section, from FSRS retrievability on that section's items.

## References

- Atkinson, R. C., & Raugh, M. R. (1975). An application of the mnemonic keyword method to the acquisition of a Russian vocabulary. *Journal of Experimental Psychology: Human Learning and Memory, 1*(2), 126–133.
- Baddeley, A., Gathercole, S., & Papagno, C. (1998). The phonological loop as a language learning device. *Psychological Review, 105*(1), 158–173.
- Brunmair, M., & Richter, T. (2019). Similarity matters: A meta-analysis of interleaved learning and its moderators. *Psychological Bulletin, 145*(11), 1029–1052.
- Butler, A. C., Karpicke, J. D., & Roediger, H. L. (2008). Correcting a metacognitive error: Feedback increases retention of low-confidence correct responses. *Journal of Experimental Psychology: Learning, Memory, and Cognition, 34*(4), 918–928.
- Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: A review and quantitative synthesis. *Psychological Bulletin, 132*(3), 354–380.
- Cepeda, N. J., Vul, E., Rohrer, D., Wixted, J. T., & Pashler, H. (2008). Spacing effects in learning: A temporal ridgeline of optimal retention. *Psychological Science, 19*(11), 1095–1102.
- Clark, J. M., & Paivio, A. (1991). Dual coding theory and education. *Educational Psychology Review, 3*(3), 149–210.
- Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning techniques. *Psychological Science in the Public Interest, 14*(1), 4–58.
- Field, J. (2008). *Listening in the Language Classroom.* Cambridge University Press.
- Hattie, J., & Timperley, H. (2007). The power of feedback. *Review of Educational Research, 77*(1), 81–112.
- Karpicke, J. D., & Bauernschmidt, A. (2011). Spaced retrieval: Absolute spacing enhances learning regardless of relative spacing. *Journal of Experimental Psychology: Learning, Memory, and Cognition, 37*(5), 1250–1257.
- Karpicke, J. D., & Roediger, H. L. (2008). The critical importance of retrieval for learning. *Science, 319*(5865), 966–968.
- Kornell, N., & Bjork, R. A. (2008). Learning concepts and categories: Is spacing the "enemy of induction"? *Psychological Science, 19*(6), 585–592.
- Kornell, N., Hays, M. J., & Bjork, R. A. (2009). Unsuccessful retrieval attempts enhance subsequent learning. *Journal of Experimental Psychology: Learning, Memory, and Cognition, 35*(4), 989–998.
- Lu, M.-Y., Webb, J. M., Krus, D. J., & Fox, L. S. (1999). Using order analytic instructional hierarchies of mnemonics to facilitate learning Chinese and Japanese kanji characters. *Journal of Experimental Education, 67*(4), 293–311. †
- Metcalfe, J. (2017). Learning from errors. *Annual Review of Psychology, 68*, 465–489.
- Mondria, J.-A., & Wiersma, B. (2004). Receptive, productive, and receptive + productive L2 vocabulary learning: What difference does it make? In P. Bogaards & B. Laufer (Eds.), *Vocabulary in a Second Language* (pp. 79–100). John Benjamins.
- Morris, C. D., Bransford, J. D., & Franks, J. J. (1977). Levels of processing versus transfer appropriate processing. *Journal of Verbal Learning and Verbal Behavior, 16*(5), 519–533.
- Nation, I. S. P. (2007). The four strands. *Innovation in Language Learning and Teaching, 1*(1), 2–13.
- Nation, I. S. P. (2013). *Learning Vocabulary in Another Language* (2nd ed.). Cambridge University Press.
- Paivio, A. (1986). *Mental Representations: A Dual Coding Approach.* Oxford University Press.
- Pashler, H., Cepeda, N. J., Wixted, J. T., & Rohrer, D. (2005). When does feedback facilitate learning of words? *Journal of Experimental Psychology: Learning, Memory, and Cognition, 31*(1), 3–8.
- Quackenbush, H., & Ohso, M. (1983). *Hiragana in 48 Minutes.* Curriculum Development Centre, Canberra. †
- Rawson, K. A., & Dunlosky, J. (2011). Optimizing schedules of retrieval practice for durable and efficient learning: How much is enough? *Journal of Experimental Psychology: General, 140*(3), 283–302.
- Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science, 17*(3), 249–255.
- Rowland, C. A. (2014). The effect of testing versus restudy on retention: A meta-analytic review of the testing effect. *Psychological Bulletin, 140*(6), 1432–1463.
- Vandergrift, L., & Goh, C. C. M. (2012). *Teaching and Learning Second Language Listening: Metacognition in Action.* Routledge.
- Webb, S. (2009). The effects of receptive and productive learning of word pairs on vocabulary knowledge. *RELC Journal, 40*(3), 360–376.
- Ye, J., Su, J., & Cao, Y. (2022). A stochastic shortest path algorithm for optimizing spaced repetition scheduling. *Proceedings of the 28th ACM SIGKDD Conference on Knowledge Discovery and Data Mining*, 4381–4390.
