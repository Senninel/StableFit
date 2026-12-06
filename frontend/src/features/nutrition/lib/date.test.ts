import { afterEach, describe, expect, it, vi } from 'vitest'

import { addDays, dayLabel, parseIsoDate, stripDiacritics, toIsoDate, todayIsoDate } from './date'

// vite.config.ts runs the unit tests with TZ=Europe/Bucharest (UTC+2 in winter, UTC+3 in
// summer), so the "after midnight" cases below can fail the way they would on a phone in Romania.
describe('test environment', () => {
  it('runs in the Romanian time zone', () => {
    expect(new Date(2026, 11, 6).getTimezoneOffset()).toBe(-120)
    expect(new Date(2026, 6, 6).getTimezoneOffset()).toBe(-180)
  })
})

describe('toIsoDate / todayIsoDate', () => {
  afterEach(() => vi.useRealTimers())

  it('uses the local date, not the UTC one, just after midnight', () => {
    // 00:30 in Bucharest on 6 December is still 22:30 on 5 December in UTC.
    const justAfterMidnight = new Date(2026, 11, 6, 0, 30)
    expect(justAfterMidnight.toISOString().slice(0, 10)).toBe('2026-12-05')
    expect(toIsoDate(justAfterMidnight)).toBe('2026-12-06')
  })

  it('reads the clock for today', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 0, 1, 0, 5))
    expect(todayIsoDate()).toBe('2026-01-01')
  })

  it('pads months, days and short years', () => {
    expect(toIsoDate(new Date(2026, 0, 9))).toBe('2026-01-09')
    const early = new Date(2026, 0, 1)
    early.setFullYear(987)
    expect(toIsoDate(early)).toBe('0987-01-01')
  })
})

describe('parseIsoDate', () => {
  it('returns local midnight of the day', () => {
    const date = parseIsoDate('2026-12-06')
    expect(date?.getFullYear()).toBe(2026)
    expect(date?.getMonth()).toBe(11)
    expect(date?.getDate()).toBe(6)
    expect(date?.getHours()).toBe(0)
  })

  it.each(['', '2026-12', '06.12.2026', '2026-13-01', '2026-02-30', '2026-12-6', 'abc'])(
    'rejects %j',
    (value) => {
      expect(parseIsoDate(value)).toBeNull()
    },
  )

  it('rejects null and undefined', () => {
    expect(parseIsoDate(null)).toBeNull()
    expect(parseIsoDate(undefined)).toBeNull()
  })

  it('accepts 29 February only in leap years', () => {
    expect(parseIsoDate('2028-02-29')).not.toBeNull()
    expect(parseIsoDate('2026-02-29')).toBeNull()
  })
})

describe('addDays', () => {
  it('moves across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-12-06', 0)).toBe('2026-12-06')
  })

  it('counts calendar days across daylight saving changes', () => {
    // Romania moves the clock on 29 March and 25 October 2026 (23 and 25 hour days).
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30')
    expect(addDays('2026-03-30', -1)).toBe('2026-03-29')
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26')
    expect(addDays('2026-10-26', -1)).toBe('2026-10-25')
  })

  it('throws on an invalid date', () => {
    expect(() => addDays('nope', 1)).toThrow('Invalid date')
  })
})

describe('stripDiacritics', () => {
  it('removes Romanian diacritics (comma and cedilla forms)', () => {
    expect(stripDiacritics('sâmbătă, marți, joi, ştiu, înțeleg')).toBe(
      'sambata, marti, joi, stiu, inteleg',
    )
  })
})

describe('dayLabel', () => {
  const today = '2026-12-06'

  it('names today, yesterday and tomorrow', () => {
    expect(dayLabel('2026-12-06', today)).toEqual({
      relative: 'Azi',
      date: 'duminica, 6 decembrie',
    })
    expect(dayLabel('2026-12-05', today)).toEqual({
      relative: 'Ieri',
      date: 'sambata, 5 decembrie',
    })
    expect(dayLabel('2026-12-07', today)).toEqual({ relative: 'Maine', date: 'luni, 7 decembrie' })
  })

  it('has no relative name for other days', () => {
    expect(dayLabel('2026-12-02', today)).toEqual({ relative: null, date: 'miercuri, 2 decembrie' })
  })

  it('adds the year for another year', () => {
    expect(dayLabel('2025-12-31', today).date).toBe('miercuri, 31 decembrie 2025')
  })

  it('throws on an invalid date', () => {
    expect(() => dayLabel('2026-02-30', today)).toThrow('Invalid date')
  })
})
