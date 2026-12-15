// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Stats } from './Stats'
import { db } from '../data/db'
import { createProfile, getProfile } from '../data/repo'
import { addDays, dayKey } from '../domain/dates'

afterEach(cleanup)
beforeEach(() => Promise.all(db.tables.map(t => t.clear())))

describe('Stats screen', () => {
  it('hours studied, the honest daily need per skill, and minutes per day for two weeks', async () => {
    const today = dayKey()
    await createProfile({ targetDate: addDays(today, 100), minutesPerDay: 60, startLevel: 'zero' })
    await db.days.bulkPut([
      { day: today, xp: 0, answers: 0, correct: 0, sessions: 2, minutes: 90, questDone: false, chestOpened: false },
      { day: addDays(today, -1), xp: 0, answers: 0, correct: 0, sessions: 1, minutes: 30, questDone: false, chestOpened: false },
    ])
    render(<Stats profile={(await getProfile())!} onBack={() => {}} />)
    expect(await screen.findByText('2 ชม.')).toBeTruthy() // 120 min studied
    expect(screen.getByText(/ไวยากรณ์/)).toBeTruthy()
    expect(screen.getAllByText('นอกแอป (เฟส 3–4)').length).toBe(3) // grammar, reading, listening have no content yet
    expect(screen.getByRole('img', { name: /90 นาที/ })).toBeTruthy() // today's bar
    expect(screen.getAllByRole('img', { name: /นาที/ })).toHaveLength(14)
    expect(screen.getByText(/ต้องใช้วันละราว 90 นาที \(ตอนนี้ตั้งไว้ 60/)).toBeTruthy() // 150 h over 100 days
  })
})
