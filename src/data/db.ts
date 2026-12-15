import Dexie, { type EntityTable } from 'dexie'
import type { AnswerLog, Mistake, UserCard } from '../domain/types'
import type { StreakState } from '../domain/progress'
import type { Quest } from '../domain/planner'

export interface Settings { furigana: boolean; romaji: boolean; unlockThreshold: number; mistakeClearN: number }
export type StartLevel = 'zero' | 'kana' | 'some'

export interface Profile extends StreakState {
  id: 'me'
  targetDate: string // the ready date: be N5-ready by then (UI: วันที่พร้อมสอบ)
  examDate?: string // optional real exam date; caps intervals instead of the ready date while ahead
  level?: number // active JLPT level (default 5); new items come only from it
  sessionMinutes?: number // one study session (default 50); the day is several sessions with breaks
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
  minutes?: number // studied today, summed over sessions
  quest?: Quest
  questDone: boolean
  chestOpened: boolean
}

export interface MeaningFix { itemId: string; meaning_th: string; at: Date }
export interface OwnMnemonic { itemId: string; text: string; at: Date }

export const db = new Dexie('n5quest') as Dexie & {
  profile: EntityTable<Profile, 'id'>
  cards: EntityTable<UserCard, 'itemId'>
  logs: EntityTable<AnswerLog, 'id'>
  mistakes: EntityTable<Mistake, 'itemId'>
  days: EntityTable<DayRecord, 'day'>
  meaningFixes: EntityTable<MeaningFix, 'itemId'>
  mnemonics: EntityTable<OwnMnemonic, 'itemId'>
}

db.version(1).stores({
  profile: 'id',
  cards: 'itemId, due',
  logs: '++id, itemId, day, world',
  mistakes: 'itemId',
  days: 'day',
  meaningFixes: 'itemId',
})
// v2 (2b-2): your own mnemonics. Existing tables and data are kept.
db.version(2).stores({ mnemonics: 'itemId' })
