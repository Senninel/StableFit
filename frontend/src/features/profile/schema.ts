import { z } from 'zod'

import type {
  BiologicalSex,
  DayOfWeek,
  UpdateMyUserProfileRequest,
  UserProfileDto,
} from '@/api/generated/model'

import { sortDays } from './options'

// Mirrors UpdateMyUserProfileCommandValidator (bio ≤ 500, age 10–120, weight 20–500,
// height 50–300, kcal 500–10000, each only when present) and CreateUserProfileCommandValidator
// (name required, ≤ 200; username and email come from the account, not the form).

export const MESSAGES = {
  goal: 'Alege un obiectiv.',
  biologicalSex: 'Alege una dintre optiuni.',
  ageYears: 'Introdu o varsta intre 10 si 120 de ani.',
  heightCm: 'Introdu o inaltime intre 50 si 300 cm.',
  weightKg: 'Introdu o greutate intre 20 si 500 kg.',
  dailyCalorieTarget: 'Introdu un numar intreg intre 500 si 10000 kcal.',
  bio: 'Descrierea poate avea cel mult 500 de caractere.',
  name: 'Introdu numele tau, cel mult 200 de caractere.',
} as const

interface NumberSpec {
  min: number
  max: number
  integer: boolean
  message: string
}

/**
 * Number typed into a text input (`inputMode` keyboards, no `type="number"`). Accepts a comma
 * as the decimal separator, as in ro-RO. Empty becomes null (the API's "leave unchanged"),
 * unless the field is required.
 */
function numberText({ min, max, integer, message }: NumberSpec, required: boolean) {
  return z.string().transform((raw, ctx): number | null => {
    const text = raw.trim().replace(',', '.')
    if (text === '' && !required) return null
    const shape = integer ? /^\d+$/ : /^\d+(\.\d+)?$/
    const value = Number(text)
    if (!shape.test(text) || value < min || value > max) {
      ctx.issues.push({ code: 'custom', message, input: raw })
      return z.NEVER
    }
    return value
  })
}

const choice = (message: string) =>
  z.union([z.literal(0), z.literal(1), z.literal(2)], { error: message })

/** One of three enum values. The input allows undefined (nothing picked yet); the output does not. */
function requiredChoice(message: string) {
  return choice(message)
    .optional()
    .transform((value, ctx) => {
      if (value === undefined) {
        ctx.issues.push({ code: 'custom', message, input: value })
        return z.NEVER
      }
      return value
    })
}

const goalSchema = requiredChoice(MESSAGES.goal)

const daySchema = z.union(
  [0, 1, 2, 3, 4, 5, 6].map((d) => z.literal(d)) as [
    z.ZodLiteral<0>,
    z.ZodLiteral<1>,
    z.ZodLiteral<2>,
    z.ZodLiteral<3>,
    z.ZodLiteral<4>,
    z.ZodLiteral<5>,
    z.ZodLiteral<6>,
  ],
)

/** Which optional fields must be filled. */
export interface RequiredFields {
  biologicalSex: boolean
  ageYears: boolean
  heightCm: boolean
  weightKg: boolean
  dailyCalorieTarget: boolean
}

/**
 * The API's PUT treats null as "leave unchanged", so a value cannot be cleared once saved.
 * The profile form therefore requires every field that already has a value, instead of
 * pretending to clear it.
 */
export function requiredFromSaved(profile: UserProfileDto): RequiredFields {
  return {
    biologicalSex: profile.biologicalSex != null,
    ageYears: profile.ageYears != null,
    heightCm: profile.heightCm != null,
    weightKg: profile.weightKg != null,
    dailyCalorieTarget: profile.dailyCalorieTarget != null,
  }
}

export function createProfileSchema(required: RequiredFields) {
  return z.object({
    goal: goalSchema,
    biologicalSex: required.biologicalSex
      ? requiredChoice(MESSAGES.biologicalSex)
      : choice(MESSAGES.biologicalSex).optional(),
    ageYears: numberText(
      { min: 10, max: 120, integer: true, message: MESSAGES.ageYears },
      required.ageYears,
    ),
    heightCm: numberText(
      { min: 50, max: 300, integer: true, message: MESSAGES.heightCm },
      required.heightCm,
    ),
    weightKg: numberText(
      { min: 20, max: 500, integer: false, message: MESSAGES.weightKg },
      required.weightKg,
    ),
    dailyCalorieTarget: numberText(
      { min: 500, max: 10000, integer: true, message: MESSAGES.dailyCalorieTarget },
      required.dailyCalorieTarget,
    ),
    scheduleDays: z.array(daySchema),
    bio: z.string().trim().max(500, MESSAGES.bio),
  })
}

/** Onboarding asks for the body data the calorie estimate and partner matching need. */
export const ONBOARDING_REQUIRED: RequiredFields = {
  biologicalSex: true,
  ageYears: true,
  heightCm: true,
  weightKg: true,
  dailyCalorieTarget: false,
}

export const onboardingSchema = createProfileSchema(ONBOARDING_REQUIRED).extend({
  name: z.string().trim().min(1, MESSAGES.name).max(200, MESSAGES.name),
})

export type ProfileSchema = ReturnType<typeof createProfileSchema>
export type ProfileFormValues = z.input<ProfileSchema>
export type ProfileFormOutput = z.output<ProfileSchema>
export type OnboardingValues = z.input<typeof onboardingSchema>
export type OnboardingOutput = z.output<typeof onboardingSchema>
export type ProfileField = keyof OnboardingValues

/** Starting values for a new profile; goal stays unset until the user picks one. */
export const EMPTY_PROFILE_FORM = {
  biologicalSex: undefined,
  ageYears: '',
  heightCm: '',
  weightKg: '',
  dailyCalorieTarget: '',
  scheduleDays: [],
  bio: '',
} satisfies Partial<ProfileFormValues>

function numberToText(value: number | null | undefined): string {
  return value == null ? '' : String(value).replace('.', ',')
}

/** Saved profile → form values (numbers as ro-RO text). */
export function toFormValues(profile: UserProfileDto): ProfileFormValues {
  return {
    goal: profile.goal,
    // The spec marks biologicalSex non-nullable, but the API sends null when it is not set.
    biologicalSex: profile.biologicalSex ?? undefined,
    ageYears: numberToText(profile.ageYears),
    heightCm: numberToText(profile.heightCm),
    weightKg: numberToText(profile.weightKg),
    dailyCalorieTarget: numberToText(profile.dailyCalorieTarget),
    scheduleDays: sortDays(profile.scheduleDays),
    bio: profile.bio ?? '',
  }
}

/** Parsed form → PUT /api/user-profiles/me body. */
export function toUpdateRequest(values: ProfileFormOutput): UpdateMyUserProfileRequest {
  return {
    goal: values.goal,
    biologicalSex: values.biologicalSex satisfies BiologicalSex | undefined,
    ageYears: values.ageYears,
    heightCm: values.heightCm,
    weightKg: values.weightKg,
    dailyCalorieTarget: values.dailyCalorieTarget,
    scheduleDays: sortDays(values.scheduleDays satisfies DayOfWeek[]),
    bio: values.bio,
  }
}
