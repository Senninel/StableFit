import { describe, expect, it } from 'vitest'

import { MealType, type NutritionEntryDto } from '@/api/generated/model'

import {
  calorieProgress,
  displayFoodName,
  entriesOf,
  formatGrams,
  formatKcal,
  formatKcalNumber,
  mealLabel,
  MEALS,
  suggestedMeal,
  sumTotals,
} from './summary'

const entry = (overrides: Partial<NutritionEntryDto>): NutritionEntryDto => ({
  id: 'x',
  mealType: MealType.NUMBER_0,
  foodName: 'egg',
  calories: 0,
  proteinGrams: 0,
  carbGrams: 0,
  fatGrams: 0,
  date: '2026-12-06',
  ...overrides,
})

describe('MEALS', () => {
  it('lists the four meals in day order with Romanian labels', () => {
    expect(MEALS.map((m) => m.label)).toEqual(['Mic dejun', 'Pranz', 'Cina', 'Gustari'])
    expect(MEALS.map((m) => m.type)).toEqual([0, 1, 2, 3])
    expect(mealLabel(MealType.NUMBER_2)).toBe('Cina')
    expect(mealLabel(9 as MealType)).toBe('Masa')
  })
})

describe('sumTotals', () => {
  it('is zero for an empty day', () => {
    expect(sumTotals([])).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0 })
  })

  it('adds calories and every macro', () => {
    const totals = sumTotals([
      entry({ calories: 155.5, proteinGrams: 12.6, carbGrams: 1.1, fatGrams: 10.6 }),
      entry({ calories: 104.25, proteinGrams: 0.5, carbGrams: 27.6, fatGrams: 0.3 }),
    ])
    expect(totals.calories).toBeCloseTo(259.75)
    expect(totals.protein).toBeCloseTo(13.1)
    expect(totals.carbs).toBeCloseTo(28.7)
    expect(totals.fat).toBeCloseTo(10.9)
  })
})

describe('entriesOf', () => {
  it('keeps only the entries of one meal', () => {
    const list = [
      entry({ id: 'a', mealType: MealType.NUMBER_0 }),
      entry({ id: 'b', mealType: MealType.NUMBER_3 }),
      entry({ id: 'c', mealType: MealType.NUMBER_0 }),
    ]
    expect(entriesOf(list, MealType.NUMBER_0).map((e) => e.id)).toEqual(['a', 'c'])
    expect(entriesOf(list, MealType.NUMBER_1)).toEqual([])
  })
})

describe('calorieProgress', () => {
  it('is null without a usable target', () => {
    expect(calorieProgress(500, null)).toBeNull()
    expect(calorieProgress(500, undefined)).toBeNull()
    expect(calorieProgress(500, 0)).toBeNull()
    expect(calorieProgress(500, -100)).toBeNull()
    expect(calorieProgress(500, Number.NaN)).toBeNull()
  })

  it('reports what is left under the target', () => {
    expect(calorieProgress(1250.4, 2100)).toEqual({
      target: 2100,
      remaining: 850,
      over: 0,
      fraction: 1250.4 / 2100,
    })
  })

  it('reports the excess over the target and caps the bar', () => {
    expect(calorieProgress(2220, 2100)).toEqual({
      target: 2100,
      remaining: 0,
      over: 120,
      fraction: 1,
    })
  })

  it('is exactly on target', () => {
    expect(calorieProgress(2100, 2100)).toMatchObject({ remaining: 0, over: 0, fraction: 1 })
  })

  it('starts empty', () => {
    expect(calorieProgress(0, 2100)).toMatchObject({ remaining: 2100, fraction: 0 })
  })
})

describe('suggestedMeal', () => {
  it.each([
    [0, MealType.NUMBER_0],
    [10, MealType.NUMBER_0],
    [11, MealType.NUMBER_1],
    [15, MealType.NUMBER_1],
    [16, MealType.NUMBER_2],
    [20, MealType.NUMBER_2],
    [21, MealType.NUMBER_3],
    [23, MealType.NUMBER_3],
  ])('at %i h suggests meal %i', (hour, meal) => {
    expect(suggestedMeal(hour)).toBe(meal)
  })
})

describe('formatting', () => {
  const plain = (s: string) => s.replace(/\s/g, ' ')

  it('formats kcal with ro-RO grouping and no decimals', () => {
    expect(plain(formatKcal(1250.6))).toBe('1.251 kcal')
    expect(plain(formatKcal(0))).toBe('0 kcal')
    expect(formatKcalNumber(12345)).toBe('12.345')
  })

  it('formats grams with a decimal comma', () => {
    expect(plain(formatGrams(27.64))).toBe('27,6 g')
    expect(plain(formatGrams(10))).toBe('10 g')
  })

  it('capitalises food names', () => {
    expect(displayFoodName(' chicken breast ')).toBe('Chicken breast')
    expect(displayFoodName('')).toBe('')
  })
})
