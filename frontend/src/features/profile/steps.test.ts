import { describe, expect, it } from 'vitest'

import { FIELD_ORDER } from './form-errors'
import { getStep, ONBOARDING_STEPS, stepOfField } from './steps'

describe('onboarding steps', () => {
  it('goes goal → body → schedule → name and kcal', () => {
    expect(ONBOARDING_STEPS.map((s) => s.fields)).toEqual([
      ['goal'],
      ['biologicalSex', 'ageYears', 'heightCm', 'weightKg'],
      ['scheduleDays'],
      ['name', 'dailyCalorieTarget'],
    ])
  })

  it('finds the step of a field (for jumping to a server error)', () => {
    expect(stepOfField('goal')).toBe(0)
    expect(stepOfField('weightKg')).toBe(1)
    expect(stepOfField('name')).toBe(3)
    expect(stepOfField('bio')).toBe(3)
  })

  it('every field the summary knows is reachable', () => {
    for (const field of FIELD_ORDER) expect(getStep(stepOfField(field))).toBeDefined()
    expect(() => getStep(9)).toThrow(RangeError)
  })
})
