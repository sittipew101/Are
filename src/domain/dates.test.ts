import { describe, it, expect } from 'vitest'
import { dayKey, daysBetween, addDays, parseDay } from './dates'

describe('local dates (TZ=Asia/Bangkok)', () => {
  it('runs under Bangkok time', () => {
    expect(new Date('2026-12-15T00:00:00Z').getTimezoneOffset()).toBe(-420)
  })
  it('uses the local day, not the UTC day, near midnight', () => {
    // 00:30 on Dec 16 in Bangkok is still Dec 15 in UTC
    expect(dayKey(new Date('2026-12-15T17:30:00Z'))).toBe('2026-12-16')
    expect(dayKey(new Date('2026-12-15T16:59:00Z'))).toBe('2026-12-15')
  })
  it('counts days between keys', () => {
    expect(daysBetween('2026-12-15', '2027-01-01')).toBe(17)
    expect(daysBetween('2026-12-15', '2026-12-15')).toBe(0)
    expect(daysBetween('2026-12-16', '2026-12-15')).toBe(-1)
  })
  it('adds days across month/year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28')
  })
  it('parses to local midnight', () => {
    const d = parseDay('2026-12-16')
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 16, 0])
  })
})
