import { isApiError } from '@/api/client'

import { MESSAGES, type ProfileField } from './schema'

/**
 * ASP.NET returns validation errors keyed by the C# property name (`AgeYears`), with English
 * FluentValidation text. Map each key to its form field and show our own Romanian message for
 * that field instead (the client rules mirror the server's, so the message fits).
 */
const SERVER_KEYS: Record<string, ProfileField> = {
  Goal: 'goal',
  BiologicalSex: 'biologicalSex',
  AgeYears: 'ageYears',
  HeightCm: 'heightCm',
  WeightKg: 'weightKg',
  DailyCalorieTarget: 'dailyCalorieTarget',
  ScheduleDays: 'scheduleDays',
  Bio: 'bio',
  Name: 'name',
}

export interface MappedProfileError {
  fields: Partial<Record<ProfileField, string>>
  form: string | null
}

const GENERIC = 'Nu am putut salva profilul. Incearca din nou.'
const NETWORK = 'Nu am putut contacta serverul. Verifica conexiunea si incearca din nou.'

function mapValidationErrors(errors: Record<string, unknown>): MappedProfileError {
  const fields: MappedProfileError['fields'] = {}
  let unknown = false
  for (const key of Object.keys(errors)) {
    const field = SERVER_KEYS[key]
    if (field) fields[field] = field === 'scheduleDays' ? GENERIC : MESSAGES[field]
    else unknown = true
  }
  // Username and Email come from the account, not from a field the user can fix here.
  return { fields, form: unknown ? 'Datele contului nu sunt valide pentru profil.' : null }
}

/** 409: another profile already uses this account's username or email. */
function conflictMessage(detail: string): string {
  if (/username/i.test(detail)) {
    return 'Alt profil foloseste deja numele tau de utilizator, asa ca nu putem crea profilul.'
  }
  if (/email/i.test(detail)) {
    return 'Alt profil foloseste deja emailul contului tau, asa ca nu putem crea profilul.'
  }
  return GENERIC
}

export function mapProfileError(error: unknown): MappedProfileError {
  if (!isApiError(error)) return { fields: {}, form: GENERIC }
  if (error.status === 0) return { fields: {}, form: NETWORK }

  if (error.status === 400 && error.problem?.errors) {
    return mapValidationErrors(error.problem.errors)
  }

  if (error.status === 409) {
    return { fields: {}, form: conflictMessage(error.problem?.detail ?? '') }
  }

  return { fields: {}, form: GENERIC }
}
