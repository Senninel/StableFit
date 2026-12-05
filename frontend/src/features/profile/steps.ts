import type { ProfileField } from './schema'

export interface OnboardingStep {
  title: string
  description: string
  fields: readonly ProfileField[]
}

/** Onboarding split by topic, goal first. Experience is not asked: the API has no field for it. */
export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  {
    title: 'Care este obiectivul tau?',
    description: 'Dupa el iti potrivim caloriile si partenerii. Il poti schimba oricand.',
    fields: ['goal'],
  },
  {
    title: 'Despre corpul tau',
    description: 'Pentru estimarea caloriilor si potrivirea cu parteneri apropiati ca nivel.',
    fields: ['biologicalSex', 'ageYears', 'heightCm', 'weightKg'],
  },
  {
    title: 'Cand te antrenezi?',
    description: 'Partenerii cu zile comune apar primii. Poti sari peste acest pas.',
    fields: ['scheduleDays'],
  },
  {
    title: 'Ultimul pas',
    description: 'Cum vrei sa apari in aplicatie si cate calorii tintesti.',
    fields: ['name', 'dailyCalorieTarget'],
  },
]

/** Index of the step that holds a field (bio is not asked in onboarding: falls on the last step). */
export function stepOfField(field: ProfileField): number {
  const index = ONBOARDING_STEPS.findIndex((s) => s.fields.includes(field))
  return index === -1 ? ONBOARDING_STEPS.length - 1 : index
}

export function getStep(index: number): OnboardingStep {
  const step = ONBOARDING_STEPS[index]
  if (!step) throw new RangeError(`No onboarding step ${index}`)
  return step
}
