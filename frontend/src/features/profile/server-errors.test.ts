import { describe, expect, it } from 'vitest'

import { ApiError } from '@/api/client'

import { MESSAGES } from './schema'
import { mapProfileError } from './server-errors'

describe('mapProfileError', () => {
  it('maps PascalCase validation keys to fields with the Romanian message', () => {
    const error = new ApiError(400, {
      errors: {
        AgeYears: ["'Age Years' must be between 10 and 120. You entered 5."],
        Name: ["'Name' must not be empty."],
      },
    })
    expect(mapProfileError(error)).toEqual({
      fields: { ageYears: MESSAGES.ageYears, name: MESSAGES.name },
      form: null,
    })
  })

  it('reports account fields (Username, Email) at form level', () => {
    const error = new ApiError(400, { errors: { Email: ['not valid'] } })
    expect(mapProfileError(error)).toEqual({
      fields: {},
      form: 'Datele contului nu sunt valide pentru profil.',
    })
  })

  it('explains a 409 for a username or email already used by another profile', () => {
    expect(
      mapProfileError(new ApiError(409, { detail: 'Username is already in use.' })).form,
    ).toMatch(/numele tau de utilizator/)
    expect(mapProfileError(new ApiError(409, { detail: 'Email is already in use.' })).form).toMatch(
      /emailul contului/,
    )
  })

  it('network and unknown errors become a plain form message', () => {
    expect(mapProfileError(new ApiError(0, null)).form).toMatch(/conexiunea/)
    expect(mapProfileError(new ApiError(500, null)).form).toBe(
      'Nu am putut salva profilul. Incearca din nou.',
    )
    expect(mapProfileError(new Error('x')).form).toBe(
      'Nu am putut salva profilul. Incearca din nou.',
    )
  })
})
