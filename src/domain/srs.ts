import { fsrs, createEmptyCard, generatorParameters, State, type Card, type Grade } from 'ts-fsrs'

const scheduler = fsrs(generatorParameters({ enable_fuzz: true }))

export const newCard = (now: Date): Card => createEmptyCard(now)
export const grade = (card: Card, rating: Grade, now: Date): Card => scheduler.next(card, now, rating).card

export const MASTERED_STABILITY_DAYS = 7
export const isMastered = (c: Card): boolean => c.state === State.Review && c.stability >= MASTERED_STABILITY_DAYS
