import { z } from 'zod'

export const GRAMS_MIN = 1
export const GRAMS_MAX = 5000
/** AddNutritionEntryCommandValidator: ServingDescription at most 50 characters. */
export const DESCRIPTION_MAX = 50
/** AddNutritionEntryCommandValidator: Calories between 0 and 10 000 per entry. */
export const CALORIES_MAX = 10_000

const WHOLE_NUMBER = /^\d{1,6}$/

/** The typed amount as whole grams, or null while it is not a valid amount. */
export function parseGrams(value: string): number | null {
  const trimmed = value.trim()
  if (!WHOLE_NUMBER.test(trimmed)) return null
  const grams = Number(trimmed)
  return grams >= GRAMS_MIN && grams <= GRAMS_MAX ? grams : null
}

/** The "add food" form. Amounts are whole grams; the food values come from Spoonacular. */
export const addFoodSchema = z.object({
  grams: z
    .string()
    .trim()
    .min(1, 'Introdu cantitatea in grame, de exemplu 150.')
    .regex(WHOLE_NUMBER, 'Introdu un numar intreg de grame, de exemplu 150.')
    .refine((value) => parseGrams(value) !== null, {
      error: `Cantitatea trebuie sa fie intre ${GRAMS_MIN} si ${GRAMS_MAX} g.`,
    }),
  servingDescription: z
    .string()
    .trim()
    .max(DESCRIPTION_MAX, `Descrierea poate avea cel mult ${DESCRIPTION_MAX} de caractere.`),
})

export type AddFoodValues = z.input<typeof addFoodSchema>
