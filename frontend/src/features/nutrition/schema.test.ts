import { describe, expect, it } from 'vitest'

import { addFoodSchema, parseGrams } from './schema'

describe('parseGrams', () => {
  it.each([
    ['150', 150],
    [' 1 ', 1],
    ['5000', 5000],
  ])('reads %j as %i g', (value, grams) => {
    expect(parseGrams(value)).toBe(grams)
  })

  it.each(['', '0', '5001', '12,5', '-3', 'abc', '1e3', '9999999'])('rejects %j', (value) => {
    expect(parseGrams(value)).toBeNull()
  })
})

describe('addFoodSchema', () => {
  const errorOf = (values: { grams: string; servingDescription: string }) => {
    const result = addFoodSchema.safeParse(values)
    return result.success ? null : result.error.issues[0]?.message
  }

  it('accepts a valid amount and an optional description', () => {
    expect(errorOf({ grams: '150', servingDescription: '' })).toBeNull()
    expect(errorOf({ grams: '150', servingDescription: '1 cana' })).toBeNull()
  })

  it('explains how to fix the amount', () => {
    expect(errorOf({ grams: ' ', servingDescription: '' })).toBe(
      'Introdu cantitatea in grame, de exemplu 150.',
    )
    expect(errorOf({ grams: '12,5', servingDescription: '' })).toBe(
      'Introdu un numar intreg de grame, de exemplu 150.',
    )
    expect(errorOf({ grams: '0', servingDescription: '' })).toBe(
      'Cantitatea trebuie sa fie intre 1 si 5000 g.',
    )
  })

  it('limits the description to 50 characters like the server', () => {
    expect(errorOf({ grams: '100', servingDescription: 'a'.repeat(50) })).toBeNull()
    expect(errorOf({ grams: '100', servingDescription: 'a'.repeat(51) })).toBe(
      'Descrierea poate avea cel mult 50 de caractere.',
    )
  })
})
