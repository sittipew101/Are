import { fsrs, createEmptyCard, generatorParameters, State, type Card, type Grade } from 'ts-fsrs'
import { daysBetween } from './dates'

const schedulers = new Map<number | undefined, ReturnType<typeof fsrs>>()
const scheduler = (maxInterval?: number) => {
  if (!schedulers.has(maxInterval)) schedulers.set(maxInterval, fsrs(generatorParameters({ enable_fuzz: true, ...(maxInterval ? { maximum_interval: maxInterval } : {}) })))
  return schedulers.get(maxInterval)!
}

export const newCard = (now: Date): Card => createEmptyCard(now)
// maxInterval (days): see intervalCap. Stability still grows, so lifting the cap later gives long intervals at once.
export const grade = (card: Card, rating: Grade, now: Date, maxInterval?: number): Card => scheduler(maxInterval).next(card, now, rating).card

// Never below this, so the cap can't reach 0 and make every card due daily near (or on) the date.
export const MIN_CAP_DAYS = 3

// Intervals end by the exam date if it is still ahead, else by the ready date if still ahead; after both, no cap.
export function intervalCap(today: string, readyDate: string, examDate?: string): number | undefined {
  const date = [examDate, readyDate].find(d => d && d >= today)
  return date ? Math.max(MIN_CAP_DAYS, daysBetween(today, date)) : undefined
}

export const MASTERED_STABILITY_DAYS = 7
export const isMastered = (c: Card): boolean => c.state === State.Review && c.stability >= MASTERED_STABILITY_DAYS
