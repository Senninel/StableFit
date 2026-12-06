import { describe, expect, it } from 'vitest'

import { loginSchema, PASSWORDS_DIFFER, registerSchema } from './schema'

const firstError = (
  result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } },
  field: string,
) => result.error?.issues.find((i) => i.path[0] === field)?.message

describe('loginSchema', () => {
  it('accepts a valid email and any non-empty password', () => {
    expect(loginSchema.safeParse({ email: ' ana@exemplu.ro ', password: 'x' })).toMatchObject({
      success: true,
      data: { email: 'ana@exemplu.ro' },
    })
  })

  it.each(['test@test', 'ana@localhost'])('accepts %j like the backend does', (email) => {
    expect(loginSchema.safeParse({ email, password: 'x' }).success).toBe(true)
  })

  it.each([
    ['', 'Introdu adresa de email'],
    ['ana', 'Introdu un email valid, de exemplu nume@exemplu.ro'],
    ['ana@', 'Introdu un email valid, de exemplu nume@exemplu.ro'],
    ['@exemplu.ro', 'Introdu un email valid, de exemplu nume@exemplu.ro'],
    ['a@b@c', 'Introdu un email valid, de exemplu nume@exemplu.ro'],
  ])('rejects email %j', (email, message) => {
    expect(firstError(loginSchema.safeParse({ email, password: 'x' }), 'email')).toBe(message)
  })

  it('requires a password', () => {
    expect(firstError(loginSchema.safeParse({ email: 'a@b.ro', password: '' }), 'password')).toBe(
      'Introdu parola',
    )
  })
})

describe('registerSchema', () => {
  const valid = {
    username: 'ana.pop',
    email: 'ana@exemplu.ro',
    password: 'parola123',
    confirmPassword: 'parola123',
  }

  it('accepts valid input', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true)
  })

  it.each([
    ['', 'Alege un nume de utilizator'],
    ['ab', 'Numele de utilizator trebuie sa aiba cel putin 3 caractere'],
    ['a'.repeat(51), 'Numele de utilizator poate avea cel mult 50 de caractere'],
    [
      'ana pop',
      'Foloseste doar litere fara diacritice, cifre si caracterele . _ - @ + (fara spatii)',
    ],
    [
      'ștefan',
      'Foloseste doar litere fara diacritice, cifre si caracterele . _ - @ + (fara spatii)',
    ],
  ])('rejects username %j', (username, message) => {
    expect(firstError(registerSchema.safeParse({ ...valid, username }), 'username')).toBe(message)
  })

  it.each([
    ['', 'Alege o parola'],
    ['abc1', 'Parola trebuie sa aiba cel putin 8 caractere'],
    ['a1'.repeat(51), 'Parola poate avea cel mult 100 de caractere'],
    ['parolalunga', 'Adauga cel putin o cifra, de exemplu 7'],
    ['PAROLA123', 'Adauga cel putin o litera mica'],
  ])('rejects password %j', (password, message) => {
    expect(
      firstError(
        registerSchema.safeParse({ ...valid, password, confirmPassword: password }),
        'password',
      ),
    ).toBe(message)
  })

  it('rejects emails over 320 characters', () => {
    const email = `${'a'.repeat(64)}@${`${'b'.repeat(60)}.`.repeat(5)}ro`
    expect(email.length).toBeGreaterThan(320)
    expect(firstError(registerSchema.safeParse({ ...valid, email }), 'email')).toBeDefined()
  })

  it('accepts a matching confirmation', () => {
    expect(firstError(registerSchema.safeParse(valid), 'confirmPassword')).toBeUndefined()
  })

  it('rejects a confirmation that differs, on the confirm field', () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: 'parola124' })
    expect(firstError(result, 'confirmPassword')).toBe(PASSWORDS_DIFFER)
    expect(firstError(result, 'password')).toBeUndefined()
  })

  it('still reports the mismatch when the password itself is invalid', () => {
    const result = registerSchema.safeParse({
      ...valid,
      password: 'scurt',
      confirmPassword: 'alta',
    })
    expect(firstError(result, 'confirmPassword')).toBe(PASSWORDS_DIFFER)
  })

  it('asks for the confirmation when it is empty', () => {
    const result = registerSchema.safeParse({ ...valid, confirmPassword: '' })
    expect(firstError(result, 'confirmPassword')).toBe('Scrie parola inca o data')
  })
})
