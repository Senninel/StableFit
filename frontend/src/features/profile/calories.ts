import { BiologicalSex } from '@/api/generated/model'

export interface CalorieInputs {
  sex: BiologicalSex | null | undefined
  weightKg: number | null | undefined
  heightCm: number | null | undefined
  ageYears: number | null | undefined
}

/** Moderate activity (exercise 3–5 days a week). */
export const MODERATE_ACTIVITY = 1.55

/**
 * Daily calorie estimate, carried over from the Blazor profile page: Mifflin-St Jeor BMR times
 * a moderate activity factor. Without a sex, it uses the midpoint of the two constants (-78).
 * Returns null until age, weight and height are known. A rough start; the two-step TDEE
 * estimator from the research roadmap will replace it.
 */
export function estimateDailyCalories({
  sex,
  weightKg,
  heightCm,
  ageYears,
}: CalorieInputs): number | null {
  if (weightKg == null || heightCm == null || ageYears == null) return null
  const base = 10 * weightKg + 6.25 * heightCm - 5 * ageYears
  const offset = sex === BiologicalSex.NUMBER_0 ? 5 : sex === BiologicalSex.NUMBER_1 ? -161 : -78
  return Math.round((base + offset) * MODERATE_ACTIVITY)
}
