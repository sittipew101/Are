// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import App from './App'
import { db } from './data/db'
import { createProfile } from './data/repo'
import { addDays, dayKey } from './domain/dates'

afterEach(cleanup)
beforeEach(async () => {
  await Promise.all(db.tables.map(t => t.clear()))
  await createProfile({ targetDate: addDays(dayKey(), 60), minutesPerDay: 30, startLevel: 'zero' })
})

const back = () => act(() => { window.dispatchEvent(new PopStateEvent('popstate')) })

describe('App navigation', () => {
  it("the phone's back button returns to the previous screen instead of leaving the app", async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'สถิติ' }))
    expect(await screen.findByRole('heading', { name: 'สถิติ' })).toBeTruthy()
    back()
    fireEvent.click(await screen.findByRole('button', { name: 'ตั้งค่า' }))
    fireEvent.click(await screen.findByText('แหล่งข้อมูลและสัญญาอนุญาต'))
    back()
    expect(await screen.findByRole('heading', { name: 'ตั้งค่า' })).toBeTruthy()
    back()
    expect(await screen.findByRole('button', { name: 'สถิติ' })).toBeTruthy()
    await screen.findByRole('button', { name: /เริ่มภารกิจ|ทำภารกิจต่อ|เรียนต่อ/ }) // let Home finish loading
  })
  it('a double tap on ← goes back once, never past the app', async () => {
    const spy = vi.spyOn(history, 'back').mockImplementation(() => {})
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'สถิติ' }))
    const arrow = await screen.findByRole('button', { name: /ย้อนกลับ/ })
    fireEvent.click(arrow)
    fireEvent.click(arrow)
    expect(spy).toHaveBeenCalledTimes(1)
    back()
    await screen.findByRole('button', { name: /เริ่มภารกิจ|ทำภารกิจต่อ|เรียนต่อ/ })
    spy.mockRestore()
  })
})
