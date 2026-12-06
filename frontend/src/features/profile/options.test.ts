import { describe, expect, it } from 'vitest'

import { sortDays, WEEK_DAYS } from './options'

describe('week days', () => {
  it('lists Luni..Duminica as .NET DayOfWeek values 1..6, 0 (0 is Sunday)', () => {
    expect(WEEK_DAYS.map((d) => [d.label, d.value])).toEqual([
      ['Luni', 1],
      ['Marti', 2],
      ['Miercuri', 3],
      ['Joi', 4],
      ['Vineri', 5],
      ['Sambata', 6],
      ['Duminica', 0],
    ])
  })

  it('sortDays orders Monday first and drops duplicates', () => {
    expect(sortDays([0, 5, 1, 5, 3])).toEqual([1, 3, 5, 0])
  })
})
