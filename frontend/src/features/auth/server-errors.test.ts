import { describe, expect, it } from 'vitest'

import { ApiError } from '@/api/client'

import { mapAuthError } from './server-errors'

describe('mapAuthError', () => {
  it('maps 400 validation keys (PascalCase) onto fields with Romanian text', () => {
    const error = new ApiError(400, {
      status: 400,
      errors: { Email: ["'Email' is not a valid email address."], Password: ['too short'] },
    })
    const mapped = mapAuthError(error, 'register')
    expect(mapped.form).toBeUndefined()
    expect(mapped.fields.email).toMatch(/email valid/)
    expect(mapped.fields.password).toMatch(/intre 8 si 100/)
  })

  it('puts unknown validation keys in a form-level message', () => {
    const mapped = mapAuthError(new ApiError(400, { errors: { Other: ['x'] } }), 'login')
    expect(mapped.form).toBeDefined()
  })

  it('maps a login 401 to a form-level message', () => {
    const mapped = mapAuthError(
      new ApiError(401, { status: 401, detail: 'Invalid email or password.' }),
      'login',
    )
    expect(mapped).toEqual({
      fields: {},
      form: 'Email sau parola incorecta. Verifica datele si incearca din nou.',
    })
  })

  it('maps Identity 409 descriptions to the matching fields', () => {
    const error = new ApiError(409, {
      status: 409,
      detail: "Username 'ana' is already taken.; Email 'ana@exemplu.ro' is already taken.",
    })
    const mapped = mapAuthError(error, 'register')
    expect(mapped.form).toBeUndefined()
    expect(mapped.fields.username).toMatch(/deja folosit/)
    expect(mapped.fields.email).toMatch(/Exista deja un cont/)
  })

  it('maps Identity password rules to the password field', () => {
    const error = new ApiError(409, {
      detail: "Passwords must have at least one lowercase ('a'-'z').",
    })
    expect(mapAuthError(error, 'register').fields.password).toBeDefined()
  })

  it('falls back to a form message for unknown 409 details', () => {
    const mapped = mapAuthError(new ApiError(409, { detail: 'Something else' }), 'register')
    expect(mapped.form).toMatch(/Nu am putut crea contul/)
  })

  it('reports network failures', () => {
    expect(mapAuthError(new ApiError(0, null), 'login').form).toMatch(/conecta la server/)
  })

  it('handles non-API errors and 500s', () => {
    expect(mapAuthError(new Error('boom'), 'login').form).toMatch(/neasteptata/)
    expect(mapAuthError(new ApiError(500, null), 'register').form).toMatch(/neasteptata/)
  })
})
