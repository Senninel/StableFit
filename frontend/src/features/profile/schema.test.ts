import { describe, expect, it } from 'vitest'

import type { UserProfileDto } from '@/api/generated/model'

import {
  createProfileSchema,
  EMPTY_PROFILE_FORM,
  MESSAGES,
  onboardingSchema,
  requiredFromSaved,
  toFormValues,
  toUpdateRequest,
} from './schema'

const NONE_REQUIRED = {
  biologicalSex: false,
  ageYears: false,
  heightCm: false,
  weightKg: false,
  dailyCalorieTarget: false,
}

const valid = {
  ...EMPTY_PROFILE_FORM,
  goal: 1,
  biologicalSex: 0,
  ageYears: '25',
  heightCm: '180',
  weightKg: '75,5',
  name: 'Andrei',
}

function messages(result: {
  success: boolean
  error?: { issues: { path: PropertyKey[]; message: string }[] }
}) {
  return Object.fromEntries((result.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]))
}

describe('onboardingSchema', () => {
  it('parses text numbers (comma decimals) and keeps optional kcal empty as null', () => {
    const result = onboardingSchema.parse(valid)
    expect(result).toMatchObject({
      goal: 1,
      biologicalSex: 0,
      ageYears: 25,
      heightCm: 180,
      weightKg: 75.5,
      dailyCalorieTarget: null,
      name: 'Andrei',
    })
  })

  it('requires goal, sex, age, height, weight and a name, in Romanian', () => {
    const result = onboardingSchema.safeParse({ ...EMPTY_PROFILE_FORM, name: '  ' })
    expect(messages(result)).toEqual({
      goal: MESSAGES.goal,
      biologicalSex: MESSAGES.biologicalSex,
      ageYears: MESSAGES.ageYears,
      heightCm: MESSAGES.heightCm,
      weightKg: MESSAGES.weightKg,
      name: MESSAGES.name,
    })
  })

  it.each([
    ['ageYears', '9'],
    ['ageYears', '121'],
    ['ageYears', '25,5'],
    ['heightCm', '49'],
    ['heightCm', '301'],
    ['weightKg', '19,9'],
    ['weightKg', '500,1'],
    ['weightKg', '7O'],
    ['dailyCalorieTarget', '499'],
    ['dailyCalorieTarget', '10001'],
  ])('rejects %s = %s (backend ranges)', (field, value) => {
    const result = onboardingSchema.safeParse({ ...valid, [field]: value })
    expect(messages(result)).toEqual({ [field]: MESSAGES[field as keyof typeof MESSAGES] })
  })

  it.each([
    ['ageYears', '10', 10],
    ['ageYears', '120', 120],
    ['heightCm', '50', 50],
    ['weightKg', '20', 20],
    ['weightKg', '500', 500],
    ['weightKg', ' 61.5 ', 61.5],
    ['dailyCalorieTarget', '10000', 10000],
  ])('accepts the edge %s = %s', (field, value, parsed) => {
    expect(onboardingSchema.parse({ ...valid, [field]: value })[field as 'ageYears']).toBe(parsed)
  })

  it('limits name to 200 and bio to 500 characters', () => {
    expect(messages(onboardingSchema.safeParse({ ...valid, name: 'a'.repeat(201) }))).toEqual({
      name: MESSAGES.name,
    })
    expect(messages(onboardingSchema.safeParse({ ...valid, bio: 'a'.repeat(501) }))).toEqual({
      bio: MESSAGES.bio,
    })
  })
})

describe('createProfileSchema (profile page)', () => {
  it('leaves empty optional fields as null ("unchanged" for the API)', () => {
    const result = createProfileSchema(NONE_REQUIRED).parse({ ...EMPTY_PROFILE_FORM, goal: 2 })
    expect(result).toMatchObject({
      goal: 2,
      ageYears: null,
      weightKg: null,
      biologicalSex: undefined,
    })
  })

  it('requires fields that already have a saved value, since PUT cannot clear them', () => {
    const schema = createProfileSchema({ ...NONE_REQUIRED, ageYears: true })
    const result = schema.safeParse({ ...EMPTY_PROFILE_FORM, goal: 2 })
    expect(messages(result)).toEqual({ ageYears: MESSAGES.ageYears })
  })
})

const dto: UserProfileDto = {
  id: 'p1',
  userId: 'u1',
  username: 'ana',
  name: 'Ana',
  email: 'ana@exemplu.ro',
  bio: null,
  goal: 0,
  scheduleDays: [0, 3, 1],
  ageYears: 30,
  weightKg: 61.5,
  heightCm: null,
  biologicalSex: null as unknown as undefined, // the API sends null despite the spec
  dailyCalorieTarget: 1900,
}

describe('mapping', () => {
  it('turns a saved profile into form text, Monday-first days', () => {
    expect(toFormValues(dto)).toEqual({
      goal: 0,
      biologicalSex: undefined,
      ageYears: '30',
      heightCm: '',
      weightKg: '61,5',
      dailyCalorieTarget: '1900',
      scheduleDays: [1, 3, 0],
      bio: '',
    })
  })

  it('requiredFromSaved marks only the fields with a value', () => {
    expect(requiredFromSaved(dto)).toEqual({
      biologicalSex: false,
      ageYears: true,
      heightCm: false,
      weightKg: true,
      dailyCalorieTarget: true,
    })
  })

  it('round-trips into the PUT body', () => {
    const parsed = createProfileSchema(requiredFromSaved(dto)).parse(toFormValues(dto))
    expect(toUpdateRequest(parsed)).toEqual({
      goal: 0,
      biologicalSex: undefined,
      ageYears: 30,
      heightCm: null,
      weightKg: 61.5,
      dailyCalorieTarget: 1900,
      scheduleDays: [1, 3, 0],
      bio: '',
    })
  })
})
