import { MealType, type NutritionEntryDto } from '@/api/generated/model'

/** The four meals in day order, with their Romanian labels. */
export const MEALS: ReadonlyArray<{ type: MealType; label: string }> = [
  { type: MealType.NUMBER_0, label: 'Mic dejun' },
  { type: MealType.NUMBER_1, label: 'Pranz' },
  { type: MealType.NUMBER_2, label: 'Cina' },
  { type: MealType.NUMBER_3, label: 'Gustari' },
]

export function mealLabel(type: MealType): string {
  return MEALS.find((meal) => meal.type === type)?.label ?? 'Masa'
}

export interface Totals {
  calories: number
  protein: number
  carbs: number
  fat: number
}

type Macros = Pick<NutritionEntryDto, 'calories' | 'proteinGrams' | 'carbGrams' | 'fatGrams'>

/** Sums calories and macros. Rounding happens only when the numbers are shown. */
export function sumTotals(entries: readonly Macros[]): Totals {
  return entries.reduce<Totals>(
    (sum, e) => ({
      calories: sum.calories + e.calories,
      protein: sum.protein + e.proteinGrams,
      carbs: sum.carbs + e.carbGrams,
      fat: sum.fat + e.fatGrams,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

export function entriesOf<T extends { mealType: MealType }>(entries: readonly T[], meal: MealType) {
  return entries.filter((e) => e.mealType === meal)
}

export interface CalorieProgress {
  target: number
  /** Whole kcal still left today; 0 once the target is reached. */
  remaining: number
  /** Whole kcal above the target; 0 while under it. */
  over: number
  /** Share of the target eaten, capped at 1 for the progress bar. */
  fraction: number
}

/** Eaten vs the daily target, or null when there is no usable target. */
export function calorieProgress(
  eaten: number,
  target: number | null | undefined,
): CalorieProgress | null {
  if (target == null || !Number.isFinite(target) || target <= 0) return null
  const difference = Math.round(target - eaten)
  return {
    target,
    remaining: Math.max(0, difference),
    over: Math.max(0, -difference),
    fraction: Math.min(1, Math.max(0, eaten / target)),
  }
}

/** The meal that fits the time of day, for the "add your first food" shortcut. */
export function suggestedMeal(hour: number): MealType {
  if (hour < 11) return MealType.NUMBER_0
  if (hour < 16) return MealType.NUMBER_1
  if (hour < 21) return MealType.NUMBER_2
  return MealType.NUMBER_3
}

const KCAL = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 })
const GRAMS = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 1 })

/** "1.250 kcal" (ro-RO grouping, whole kcal). */
export function formatKcal(value: number): string {
  return `${KCAL.format(Math.round(value))} kcal`
}

/** The number alone, for big figures where the unit is a separate element. */
export function formatKcalNumber(value: number): string {
  return KCAL.format(Math.round(value))
}

/** "27,6 g" (decimal comma, at most one decimal). */
export function formatGrams(value: number): string {
  return `${GRAMS.format(value)} g`
}

/** Spoonacular names are lower case ("chicken breast"); show them as "Chicken breast". */
export function displayFoodName(name: string): string {
  const trimmed = name.trim()
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}
