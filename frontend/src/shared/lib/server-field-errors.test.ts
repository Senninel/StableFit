import type { Resolver } from 'react-hook-form'
import { describe, expect, it } from 'vitest'

import { type ServerFieldErrors, withServerErrors } from './server-field-errors'

const passThrough: Resolver = (values) => Promise.resolve({ values, errors: {} })
const options = { fields: {}, shouldUseNativeValidation: false }

describe('withServerErrors', () => {
  it('keeps a server error while the value is unchanged, drops it once edited', async () => {
    const serverErrors: ServerFieldErrors = new Map([
      ['email', { value: 'ana@exemplu.ro', message: 'deja folosit' }],
    ])
    const resolver = withServerErrors(passThrough, serverErrors)

    const same = await resolver({ email: 'ana@exemplu.ro' }, undefined, options)
    expect(same.errors).toEqual({ email: { type: 'server', message: 'deja folosit' } })

    const edited = await resolver({ email: 'alt@exemplu.ro' }, undefined, options)
    expect(edited.errors).toEqual({})
    expect(serverErrors.size).toBe(0)
  })

  it('lets client errors win over server errors on the same field', async () => {
    const failing: Resolver = () =>
      Promise.resolve({ values: {}, errors: { email: { type: 'too_small', message: 'client' } } })
    const serverErrors: ServerFieldErrors = new Map([['email', { value: '', message: 'server' }]])
    const result = await withServerErrors(failing, serverErrors)({ email: '' }, undefined, options)
    expect(result.errors).toEqual({ email: { type: 'too_small', message: 'client' } })
  })
})
