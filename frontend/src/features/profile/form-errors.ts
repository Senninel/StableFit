import type { FieldErrors, FieldValues } from 'react-hook-form'

import type { SummaryError } from '@/shared/components/ErrorSummary'

import type { ProfileField } from './schema'

/** Form order, so the summary lists errors top to bottom. */
export const FIELD_ORDER: readonly ProfileField[] = [
  'goal',
  'biologicalSex',
  'ageYears',
  'heightCm',
  'weightKg',
  'dailyCalorieTarget',
  'scheduleDays',
  'bio',
  'name',
]

export function summarizeErrors<T extends FieldValues>(
  errors: FieldErrors<T>,
  idPrefix: string,
  fields: readonly ProfileField[] = FIELD_ORDER,
): SummaryError[] {
  return fields.flatMap((field) => {
    const message = (errors as Record<string, { message?: unknown } | undefined>)[field]?.message
    return typeof message === 'string' ? [{ targetId: `${idPrefix}-${field}`, message }] : []
  })
}
