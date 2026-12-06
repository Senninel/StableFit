import { z } from 'zod'

// Mirrors the backend rules so client and server agree:
// - LoginCommandValidator / RegisterCommandValidator (FluentValidation)
// - ASP.NET Identity options in Infrastructure/DependencyInjection.cs: password needs a digit and
//   (Identity default) a lowercase letter; usernames allow only letters, digits and -._@+ (Identity default).

const EMAIL_INVALID = 'Introdu un email valid, de exemplu nume@exemplu.ro'

// FluentValidation 12 `EmailAddress()` (AspNetCoreCompatible mode): exactly one '@', not first or
// last. Deliberately as loose as the backend, so accounts like `test@test` can still sign in.
export const EMAIL_PATTERN = /^[^@]+@[^@]+$/

const email = z
  .string()
  .trim()
  .min(1, 'Introdu adresa de email')
  .regex(EMAIL_PATTERN, EMAIL_INVALID)

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Introdu parola'),
})

export type LoginValues = z.infer<typeof loginSchema>

export const USERNAME_PATTERN = /^[A-Za-z0-9._@+-]+$/

export const PASSWORDS_DIFFER = 'Parolele nu coincid'

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(1, 'Alege un nume de utilizator')
      .min(3, 'Numele de utilizator trebuie sa aiba cel putin 3 caractere')
      .max(50, 'Numele de utilizator poate avea cel mult 50 de caractere')
      .regex(
        USERNAME_PATTERN,
        'Foloseste doar litere fara diacritice, cifre si caracterele . _ - @ + (fara spatii)',
      ),
    email: email.max(320, 'Emailul poate avea cel mult 320 de caractere'),
    password: z
      .string()
      .min(1, 'Alege o parola')
      .min(8, 'Parola trebuie sa aiba cel putin 8 caractere')
      .max(100, 'Parola poate avea cel mult 100 de caractere')
      .regex(/\p{Nd}/u, 'Adauga cel putin o cifra, de exemplu 7')
      .regex(/\p{Ll}/u, 'Adauga cel putin o litera mica'),
    // Client-only: never sent to the API (RegisterRequest has no such field).
    confirmPassword: z.string().min(1, 'Scrie parola inca o data'),
  })
  .refine((v) => v.confirmPassword === v.password, {
    error: PASSWORDS_DIFFER,
    path: ['confirmPassword'],
    // Zod skips object refinements once a field has failed; check the match whenever both
    // passwords are typed, so a weak password does not hide "Parolele nu coincid".
    when: ({ value }) => {
      const v = value as { password?: unknown; confirmPassword?: unknown }
      return (
        typeof v.password === 'string' &&
        typeof v.confirmPassword === 'string' &&
        v.confirmPassword !== ''
      )
    },
  })

export type RegisterValues = z.infer<typeof registerSchema>
