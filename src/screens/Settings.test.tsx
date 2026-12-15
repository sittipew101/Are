// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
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
