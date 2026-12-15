// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { Settings } from './Settings'
import { DEFAULT_SETTINGS } from '../data/repo'
import type { Profile } from '../data/db'

afterEach(cleanup)

const profile = { targetDate: '2027-07-01', minutesPerDay: 30, settings: DEFAULT_SETTINGS } as Profile

describe('Settings screen', () => {
  it('opens the sources screen', () => {
    const onSources = vi.fn()
    render(<Settings profile={profile} onBack={() => {}} onSources={onSources} />)
    fireEvent.click(screen.getByRole('button', { name: /แหล่งข้อมูล/ }))
    expect(onSources).toHaveBeenCalled()
  })
  it('marks the current minutes per day', () => {
    render(<Settings profile={profile} onBack={() => {}} onSources={() => {}} />)
    expect(screen.getByRole('button', { name: '30' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: '15' }).getAttribute('aria-pressed')).toBe('false')
  })
})

describe('Settings: exam date', () => {
  it('saves an optional exam date and can clear it', async () => {
    const { db } = await import('../data/db')
    const { createProfile, getProfile } = await import('../data/repo')
    await Promise.all(db.tables.map(t => t.clear()))
    await createProfile({ targetDate: '2027-01-15', minutesPerDay: 30, startLevel: 'zero' })
    const { rerender } = render(<Settings profile={(await getProfile())!} onBack={() => {}} onSources={() => {}} />)
    fireEvent.change(screen.getByLabelText(/วันสอบจริง/), { target: { value: '2027-07-04' } })
    await vi.waitFor(async () => expect((await getProfile())!.examDate).toBe('2027-07-04'))
    rerender(<Settings profile={(await getProfile())!} onBack={() => {}} onSources={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: /ไม่ระบุ/ }))
    await vi.waitFor(async () => expect((await getProfile())!.examDate).toBeUndefined())
  })
})

describe('Settings: intensive schedule', () => {
  it('offers up to 300 minutes a day and a session length (default 50)', () => {
    render(<Settings profile={{ ...profile, minutesPerDay: 300 }} onBack={() => {}} onSources={() => {}} />)
    expect(screen.getByRole('button', { name: '300' }).getAttribute('aria-pressed')).toBe('true')
    const session = screen.getByRole('group', { name: /ความยาวต่อเซสชัน/ })
    expect(within(session).getByRole('button', { name: '50' }).getAttribute('aria-pressed')).toBe('true')
  })
})
