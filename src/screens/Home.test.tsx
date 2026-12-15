// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { Home } from './Home'
import { db } from '../data/db'
import { createProfile, getProfile } from '../data/repo'
import { addDays, dayKey } from '../domain/dates'

afterEach(cleanup)
beforeEach(() => Promise.all(db.tables.map(t => t.clear())))

const show = async (targetDate: string) => {
  await createProfile({ targetDate, minutesPerDay: 30, startLevel: 'zero' })
  render(<Home profile={(await getProfile())!} onStart={() => {}} onQuick={() => {}} onSettings={() => {}} />)
}

describe('Home: ready date', () => {
  it('counts down to the ready date', async () => {
    await show(addDays(dayKey(), 30))
    expect(await screen.findByText(/30 วันถึงวันพร้อมสอบ/)).toBeTruthy()
    expect(screen.queryByText(/โหมดทบทวน/)).toBeNull()
    await screen.findByRole('button', { name: /เริ่มภารกิจ|ทำภารกิจต่อ/ }) // let the quest load before the next test clears the DB
  })
  it('after the ready date: maintenance banner, no new-item warning, and N4 only when its content exists', async () => {
    await show(addDays(dayKey(), -1))
    expect(await screen.findByText(/โหมดทบทวน N5/)).toBeTruthy()
    expect(screen.queryByText(/เวลาไม่พอ/)).toBeNull()
    expect(screen.getByText(/เนื้อหา N4 ยังไม่มา/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /เริ่ม N4/ })).toBeNull()
  })
})

describe('Home: several sessions a day', () => {
  it('shows the session number, minutes studied today, and a break hint after a session', async () => {
    await createProfile({ targetDate: addDays(dayKey(), 30), minutesPerDay: 120, startLevel: 'zero' })
    await db.days.put({ day: dayKey(), xp: 0, answers: 5, correct: 5, sessions: 1, minutes: 48, questDone: false, chestOpened: false })
    render(<Home profile={(await getProfile())!} onStart={() => {}} onQuick={() => {}} onSettings={() => {}} />)
    expect(await screen.findByText(/เซสชันที่ 2/)).toBeTruthy()
    expect(screen.getByText(/48\/120 นาที/)).toBeTruthy()
    expect(screen.getByText(/พัก/)).toBeTruthy()
    await screen.findByRole('button', { name: /เริ่มเซสชัน/ })
  })
})

describe('Home: quick session', () => {
  it('is disabled when nothing is due (it would open an empty session)', async () => {
    await createProfile({ targetDate: addDays(dayKey(), 30), minutesPerDay: 30, startLevel: 'zero' })
    render(<Home profile={(await getProfile())!} onStart={() => {}} onQuick={() => {}} onSettings={() => {}} />)
    await screen.findByRole('button', { name: /เริ่มภารกิจ/ })
    expect((screen.getByRole('button', { name: /โหมดด่วน/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('Home: data removed while loading (reset in Settings)', () => {
  it('does not throw after the profile is gone', async () => {
    const errors: unknown[] = []
    const onRejection = (e: unknown) => errors.push(e)
    process.on('unhandledRejection', onRejection)
    await createProfile({ targetDate: addDays(dayKey(), 30), minutesPerDay: 30, startLevel: 'zero' })
    const { unmount } = render(<Home profile={(await getProfile())!} onStart={() => {}} onQuick={() => {}} onSettings={() => {}} />)
    await db.profile.clear()
    unmount()
    await new Promise(r => setTimeout(r, 300))
    process.off('unhandledRejection', onRejection)
    expect(errors).toEqual([])
  })
})
