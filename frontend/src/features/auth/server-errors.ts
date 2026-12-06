import { isApiError } from '@/api/client'

export type AuthField = 'email' | 'password' | 'username'

export interface MappedAuthError {
  fields: Partial<Record<AuthField, string>>
  form?: string
}

const NETWORK = 'Nu ne putem conecta la server. Verifica conexiunea si incearca din nou.'
const UNEXPECTED = 'A aparut o eroare neasteptata. Incearca din nou peste cateva momente.'

// Backend validation messages are in English: show our own Romanian text per field instead.
const VALIDATION_MESSAGES: Record<'login' | 'register', Record<AuthField, string>> = {
  login: {
    email: 'Introdu un email valid, de exemplu nume@exemplu.ro',
    password: 'Introdu parola',
    username: 'Numele de utilizator nu este valid',
  },
  register: {
    email: 'Introdu un email valid de cel mult 320 de caractere, de exemplu nume@exemplu.ro',
    password: 'Parola trebuie sa aiba intre 8 si 100 de caractere',
    username: 'Numele de utilizator trebuie sa aiba intre 3 si 50 de caractere',
  },
}

const FIELDS: readonly AuthField[] = ['email', 'password', 'username']

function toField(key: string): AuthField | undefined {
  const k = key.toLowerCase()
  return FIELDS.find((f) => f === k)
}

// Register failures from ASP.NET Identity come back as 409 with the English descriptions joined
// by "; " (RegisterCommandHandler). Fragile by nature: see info.md open issues.
const IDENTITY_RULES: { test: RegExp; field: AuthField; message: string }[] = [
  {
    test: /^Email '.*' is already taken/i,
    field: 'email',
    message: 'Exista deja un cont cu acest email. Intra in cont sau foloseste alt email.',
  },
  {
    test: /^Username '.*' is already taken/i,
    field: 'username',
    message: 'Acest nume de utilizator este deja folosit. Alege altul.',
  },
  {
    test: /^Username '.*' is invalid/i,
    field: 'username',
    message: 'Foloseste doar litere fara diacritice, cifre si caracterele . _ - @ + (fara spatii)',
  },
  {
    test: /^Email '.*' is invalid/i,
    field: 'email',
    message: 'Introdu un email valid, de exemplu nume@exemplu.ro',
  },
  {
    test: /^Passwords? must/i,
    field: 'password',
    message: 'Parola trebuie sa aiba cel putin 8 caractere, o cifra si o litera mica.',
  },
]

/** 400: one Romanian message per known field; any unknown key adds a form-level message. */
function mapValidationErrors(
  errors: Record<string, unknown>,
  form: 'login' | 'register',
): MappedAuthError {
  const fields: MappedAuthError['fields'] = {}
  let unknown = false
  for (const key of Object.keys(errors)) {
    const field = toField(key)
    if (field) fields[field] = VALIDATION_MESSAGES[form][field]
    else unknown = true
  }
  return unknown ? { fields, form: 'Verifica datele introduse si incearca din nou.' } : { fields }
}

/** 409 on register: match each "; "-separated Identity message to a field. */
function mapIdentityConflict(detail: string): MappedAuthError {
  const fields: MappedAuthError['fields'] = {}
  const parts = detail
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
  let unmatched = parts.length === 0
  for (const part of parts) {
    const rule = IDENTITY_RULES.find((r) => r.test.test(part))
    if (rule) fields[rule.field] ??= rule.message
    else unmatched = true
  }
  return unmatched
    ? { fields, form: 'Nu am putut crea contul. Verifica datele si incearca din nou.' }
    : { fields }
}

export function mapAuthError(error: unknown, form: 'login' | 'register'): MappedAuthError {
  if (!isApiError(error)) return { fields: {}, form: UNEXPECTED }

  if (error.status === 0) return { fields: {}, form: NETWORK }

  if (error.status === 400 && error.problem?.errors) {
    return mapValidationErrors(error.problem.errors, form)
  }

  if (form === 'login' && error.status === 401) {
    return { fields: {}, form: 'Email sau parola incorecta. Verifica datele si incearca din nou.' }
  }

  if (form === 'register' && error.status === 409) {
    return mapIdentityConflict(error.problem?.detail ?? '')
  }

  return { fields: {}, form: UNEXPECTED }
}
