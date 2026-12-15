import { WORLDS, type WorldInfo } from './syllabus'

const MIN_ANSWERS = 30

// Minutes per item from your own answer times, per world once it has MIN_ANSWERS graded answers:
// a review = 1.5 × the median answer (feedback, reading the card), a new item = 3 reviews + 0.25 min for the teach card.
// Median, so a pause mid-answer doesn't skew it. Teach-card (learn) logs are not answers; match pairs log no time (ms 0).
export function calibrate(logs: { world: number; ms: number; game: string }[], worlds: WorldInfo[] = WORLDS): WorldInfo[] {
  return worlds.map(w => {
    const ms = logs.filter(l => l.world === w.world && l.game !== 'learn' && l.ms > 0).map(l => l.ms).sort((a, b) => a - b)
    if (ms.length < MIN_ANSWERS) return w
    const median = ms.length % 2 ? ms[(ms.length - 1) / 2] : (ms[ms.length / 2 - 1] + ms[ms.length / 2]) / 2
    const minReview = (median / 60_000) * 1.5
    return { ...w, minReview, minNew: 3 * minReview + 0.25 }
  })
}
