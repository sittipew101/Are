import { implicitRating, FAST_MS, TYPE_FAST_MS } from '../domain/grading'
import { xpForAnswer } from '../domain/progress'
import type { AnswerInput } from '../data/repo'
import type { Answer } from '../games/types'

export interface SessionStats { xp: number; answers: number; correct: number; combo: number; maxCombo: number }

// Session bookkeeping that only commits after the write succeeds, so a failed save never advances the game.
// Only the first successfully saved answer per item per session updates FSRS; the session's new items get two
// (first retrieval + check round). A learn exposure is never graded: FSRS starts at the first retrieval.
export function createAnswerHandler(save: (a: AnswerInput) => Promise<void>, newIds: ReadonlySet<string> = new Set()) {
  const graded = new Map<string, number>()
  const stats: SessionStats = { xp: 0, answers: 0, correct: 0, combo: 0, maxCombo: 0 }

  async function handle(a: Answer): Promise<boolean> {
    const count = graded.get(a.itemId) ?? 0
    const gradable = a.game !== 'learn' && count < (newIds.has(a.itemId) ? 2 : 1)
    const rating = gradable ? (a.explicitRating ?? implicitRating(a.correct, a.ms, a.game === 'type' ? TYPE_FAST_MS : FAST_MS)) : null
    const xp = xpForAnswer(a.correct, stats.combo)
    try {
      await save({ itemId: a.itemId, correct: a.correct, rating, ms: a.ms, game: a.game, xp })
    } catch (e) {
      console.error(e)
      return false
    }
    if (gradable) graded.set(a.itemId, count + 1)
    const combo = a.correct ? stats.combo + 1 : 0
    Object.assign(stats, { xp: stats.xp + xp, answers: stats.answers + 1, correct: stats.correct + (a.correct ? 1 : 0), combo, maxCombo: Math.max(stats.maxCombo, combo) })
    return true
  }

  return { handle, stats }
}
