import { MinusIcon, TrendingDownIcon, DumbbellIcon, type LucideIcon } from 'lucide-react'

import { BiologicalSex, DayOfWeek, FitnessGoal } from '@/api/generated/model'

// The API sends .NET enums as integers. Labels live here, in one place.

export interface GoalOption {
  value: FitnessGoal
  label: string
  description: string
  icon: LucideIcon
}

export const GOAL_OPTIONS: readonly GoalOption[] = [
  {
    value: FitnessGoal.NUMBER_0, // WeightLoss
    label: 'Slabire',
    description: 'Pierzi grasime si pastrezi masa musculara.',
    icon: TrendingDownIcon,
  },
  {
    value: FitnessGoal.NUMBER_1, // MuscleGain
    label: 'Masa musculara',
    description: 'Castigi forta si volum.',
    icon: DumbbellIcon,
  },
  {
    value: FitnessGoal.NUMBER_2, // MaintainWeight
    label: 'Mentinere',
    description: 'Iti pastrezi greutatea si forma.',
    icon: MinusIcon,
  },
]

export const SEX_OPTIONS: readonly { value: BiologicalSex; label: string }[] = [
  { value: BiologicalSex.NUMBER_0, label: 'Barbat' }, // Male
  { value: BiologicalSex.NUMBER_1, label: 'Femeie' }, // Female
  { value: BiologicalSex.NUMBER_2, label: 'Prefer sa nu spun' }, // PreferNotToSay
]

/**
 * Week days Monday first, as people in Romania read a week. The values are .NET `DayOfWeek`,
 * where 0 is Sunday, so the order is 1, 2, 3, 4, 5, 6, 0.
 */
export const WEEK_DAYS: readonly { value: DayOfWeek; short: string; label: string }[] = [
  { value: DayOfWeek.NUMBER_1, short: 'L', label: 'Luni' },
  { value: DayOfWeek.NUMBER_2, short: 'Ma', label: 'Marti' },
  { value: DayOfWeek.NUMBER_3, short: 'Mi', label: 'Miercuri' },
  { value: DayOfWeek.NUMBER_4, short: 'J', label: 'Joi' },
  { value: DayOfWeek.NUMBER_5, short: 'V', label: 'Vineri' },
  { value: DayOfWeek.NUMBER_6, short: 'S', label: 'Sambata' },
  { value: DayOfWeek.NUMBER_0, short: 'D', label: 'Duminica' },
]

/** Days in Monday-first order, whatever order they were picked or stored in. */
export function sortDays(days: readonly DayOfWeek[]): DayOfWeek[] {
  const order = WEEK_DAYS.map((d) => d.value)
  return [...new Set(days)].sort((a, b) => order.indexOf(a) - order.indexOf(b))
}
