import { describe, expect, it } from 'vitest'

import { estimateDailyCalories } from './calories'

const body = { weightKg: 75.5, heightCm: 180, ageYears: 25 }

describe('estimateDailyCalories (Mifflin-St Jeor × 1.55, as in the Blazor page)', () => {
  it('male: +5', () => {
    // (755 + 1125 - 125 + 5) × 1.55 = 2728
    expect(estimateDailyCalories({ ...body, sex: 0 })).toBe(2728)
  })

  it('female: -161', () => {
    // (755 + 1125 - 125 - 161) × 1.55 = 2470.7
    expect(estimateDailyCalories({ ...body, sex: 1 })).toBe(2471)
  })

  it('prefer not to say or unknown: midpoint -78', () => {
    // (1755 - 78) × 1.55 = 2599.35
    expect(estimateDailyCalories({ ...body, sex: 2 })).toBe(2599)
    expect(estimateDailyCalories({ ...body, sex: undefined })).toBe(2599)
  })

  it('needs age, weight and height', () => {
    expect(estimateDailyCalories({ ...body, sex: 0, ageYears: null })).toBeNull()
    expect(estimateDailyCalories({ ...body, sex: 0, weightKg: undefined })).toBeNull()
    expect(estimateDailyCalories({ ...body, sex: 0, heightCm: null })).toBeNull()
  })
})
