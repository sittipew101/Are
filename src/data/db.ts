import Dexie, { type EntityTable } from 'dexie'
import type { AnswerLog, Mistake, UserCard } from '../domain/types'
import type { StreakState } from '../domain/progress'
import type { Quest } from '../domain/planner'

export interface Settings { furigana: boolean; romaji: boolean; unlockThreshold: number; mistakeClearN: number }
export type StartLevel = 'zero' | 'kana' | 'some'

export interface Profile extends StreakState {
  id: 'me'
  targetDate: string
  minutesPerDay: number
  startLevel: StartLevel
  settings: Settings
  xp: number
  createdAt: Date
}

export interface DayRecord {
  day: string
  xp: number
  answers: number
  correct: number
  sessions: number
  quest?: Quest
  questDone: boolean
  chestOpened: boolean
}

export interface MeaningFix { itemId: string; meaning_th: string; at: Date }

export const db = new Dexie('n5quest') as Dexie & {
  profile: EntityTable<Profile, 'id'>
  cards: EntityTable<UserCard, 'itemId'>
  logs: EntityTable<AnswerLog, 'id'>
  mistakes: EntityTable<Mistake, 'itemId'>
  days: EntityTable<DayRecord, 'day'>
  meaningFixes: EntityTable<MeaningFix, 'itemId'>
}

db.version(1).stores({
  profile: 'id',
  cards: 'itemId, due',
  logs: '++id, itemId, day, world',
  mistakes: 'itemId',
  days: 'day',
  meaningFixes: 'itemId',
})
