import { CalculatorIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Controller, useFormContext, useWatch } from 'react-hook-form'

import { ChoiceChips } from '@/shared/components/ChoiceChips'
import { Button } from '@/shared/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel, FieldTitle } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Textarea } from '@/shared/ui/textarea'

import { estimateDailyCalories } from '../calories'
import { GOAL_OPTIONS, SEX_OPTIONS, WEEK_DAYS } from '../options'
import type { ProfileFormValues } from '../schema'

// Fields shared by onboarding and the profile page. They read the form from FormProvider, so
// the onboarding form (profile fields + name) can use them too. Every input id is
// `${idPrefix}-${name}`; ErrorSummary links to those ids.

const kcal = new Intl.NumberFormat('ro-RO')

type NumberName = 'ageYears' | 'heightCm' | 'weightKg' | 'dailyCalorieTarget'

interface FieldProps {
  idPrefix: string
}

function ids(idPrefix: string, name: string) {
  const id = `${idPrefix}-${name}`
  return { id, labelId: `${id}-label`, errorId: `${id}-error`, hintId: `${id}-hint` }
}

export function GoalField({ idPrefix, cards = false }: Readonly<FieldProps & { cards?: boolean }>) {
  const { control } = useFormContext<ProfileFormValues>()
  const { id, labelId, errorId } = ids(idPrefix, 'goal')
  return (
    <Controller
      control={control}
      name="goal"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldTitle id={labelId}>Obiectivul tau</FieldTitle>
          <ChoiceChips
            options={GOAL_OPTIONS}
            value={field.value === undefined ? [] : [field.value]}
            onChange={([goal]) => field.onChange(goal)}
            onBlur={field.onBlur}
            variant={cards ? 'cards' : 'chips'}
            invalid={fieldState.invalid}
            aria-labelledby={labelId}
            aria-describedby={fieldState.invalid ? errorId : undefined}
            firstChipRef={(el) => {
              field.ref(el)
              if (el) el.id = id
            }}
          />
          <FieldError id={errorId} errors={[fieldState.error]} />
        </Field>
      )}
    />
  )
}

export function SexField({ idPrefix }: Readonly<FieldProps>) {
  const { control } = useFormContext<ProfileFormValues>()
  const { id, labelId, errorId, hintId } = ids(idPrefix, 'biologicalSex')
  return (
    <Controller
      control={control}
      name="biologicalSex"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldTitle id={labelId}>Sex biologic</FieldTitle>
          <ChoiceChips
            options={SEX_OPTIONS}
            value={field.value === undefined ? [] : [field.value]}
            onChange={([sex]) => field.onChange(sex)}
            onBlur={field.onBlur}
            invalid={fieldState.invalid}
            aria-labelledby={labelId}
            aria-describedby={fieldState.invalid ? errorId : hintId}
            firstChipRef={(el) => {
              field.ref(el)
              if (el) el.id = id
            }}
          />
          {fieldState.invalid ? (
            <FieldError id={errorId} errors={[fieldState.error]} />
          ) : (
            <FieldDescription id={hintId}>
              Il folosim doar pentru estimarea caloriilor.
            </FieldDescription>
          )}
        </Field>
      )}
    />
  )
}

interface NumberFieldProps extends FieldProps {
  name: NumberName
  label: string
  inputMode: 'numeric' | 'decimal'
  hint?: string
}

export function NumberField({
  idPrefix,
  name,
  label,
  inputMode,
  hint,
}: Readonly<NumberFieldProps>) {
  const { register, formState } = useFormContext<ProfileFormValues>()
  const { id, errorId, hintId } = ids(idPrefix, name)
  const error = formState.errors[name]
  // Below the input: the error if there is one, otherwise the hint (if any).
  let describedBy: string | undefined
  let below: ReactNode = null
  if (error) {
    describedBy = errorId
    below = <FieldError id={errorId} errors={[error]} />
  } else if (hint) {
    describedBy = hintId
    below = <FieldDescription id={hintId}>{hint}</FieldDescription>
  }
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        inputMode={inputMode}
        pattern={inputMode === 'numeric' ? '[0-9]*' : undefined}
        autoComplete="off"
        aria-invalid={!!error}
        aria-describedby={describedBy}
        {...register(name)}
      />
      {below}
    </Field>
  )
}

/** Sex, age, then height and weight side by side from `sm` (a tightly linked pair). */
export function BodyFields({ idPrefix }: Readonly<FieldProps>) {
  // Each number field always shows a hint that its error replaces, so the layout barely moves
  // when an error appears on blur (otherwise the button below can jump away from a click).
  return (
    <>
      <SexField idPrefix={idPrefix} />
      <NumberField
        idPrefix={idPrefix}
        name="ageYears"
        label="Varsta (ani)"
        inputMode="numeric"
        hint="Intre 10 si 120 de ani."
      />
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <NumberField
          idPrefix={idPrefix}
          name="heightCm"
          label="Inaltime (cm)"
          inputMode="numeric"
          hint="Intre 50 si 300 cm."
        />
        <NumberField
          idPrefix={idPrefix}
          name="weightKg"
          label="Greutate (kg)"
          inputMode="decimal"
          hint="De exemplu 72,5."
        />
      </div>
    </>
  )
}

export function ScheduleField({ idPrefix }: Readonly<FieldProps>) {
  const { control } = useFormContext<ProfileFormValues>()
  const { id, labelId, errorId, hintId } = ids(idPrefix, 'scheduleDays')
  return (
    <Controller
      control={control}
      name="scheduleDays"
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <FieldTitle id={labelId}>Zilele de antrenament</FieldTitle>
          <ChoiceChips
            multiple
            variant="days"
            options={WEEK_DAYS}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            invalid={fieldState.invalid}
            aria-labelledby={labelId}
            aria-describedby={fieldState.invalid ? errorId : hintId}
            firstChipRef={(el) => {
              field.ref(el)
              if (el) el.id = id
            }}
          />
          {fieldState.invalid ? (
            <FieldError id={errorId} errors={[fieldState.error]} />
          ) : (
            <FieldDescription id={hintId}>
              Alege zilele in care te antrenezi de obicei. Le folosim si ca sa-ti gasim parteneri.
            </FieldDescription>
          )}
        </Field>
      )}
    />
  )
}

function parseLoose(text: string | undefined): number | null {
  if (!text) return null
  const value = Number(text.trim().replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : null
}

/** Calorie target with a one-tap estimate from the body data (Mifflin-St Jeor × 1.55). */
export function CaloriesField({ idPrefix }: Readonly<FieldProps>) {
  const { control, register, setValue, formState } = useFormContext<ProfileFormValues>()
  const [sex, ageYears, heightCm, weightKg] = useWatch({
    control,
    name: ['biologicalSex', 'ageYears', 'heightCm', 'weightKg'],
  })
  const estimate = estimateDailyCalories({
    sex,
    ageYears: parseLoose(ageYears),
    heightCm: parseLoose(heightCm),
    weightKg: parseLoose(weightKg),
  })
  const { id, errorId, hintId } = ids(idPrefix, 'dailyCalorieTarget')
  const error = formState.errors.dailyCalorieTarget

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>Tinta calorica zilnica (kcal)</FieldLabel>
      <Input
        id={id}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        aria-invalid={!!error}
        aria-describedby={error ? errorId : hintId}
        {...register('dailyCalorieTarget')}
      />
      {error ? (
        <FieldError id={errorId} errors={[error]} />
      ) : (
        <FieldDescription id={hintId}>
          {estimate === null
            ? 'Completeaza varsta, inaltimea si greutatea ca sa vezi o estimare.'
            : `Estimare pentru activitate moderata: ${kcal.format(estimate)} kcal pe zi.`}
        </FieldDescription>
      )}
      {estimate !== null ? (
        // Wrapped: Field stretches its direct children to full width.
        <div>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setValue('dailyCalorieTarget', String(estimate), {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
          >
            <CalculatorIcon aria-hidden="true" />
            Foloseste estimarea
          </Button>
        </div>
      ) : null}
    </Field>
  )
}

export function BioField({ idPrefix }: Readonly<FieldProps>) {
  const { register, formState, control } = useFormContext<ProfileFormValues>()
  const bio = useWatch({ control, name: 'bio' })
  const { id, errorId, hintId } = ids(idPrefix, 'bio')
  const error = formState.errors.bio
  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor={id}>Despre tine (optional)</FieldLabel>
      <Textarea
        id={id}
        rows={3}
        aria-invalid={!!error}
        aria-describedby={error ? `${errorId} ${hintId}` : hintId}
        {...register('bio')}
      />
      {error ? <FieldError id={errorId} errors={[error]} /> : null}
      <FieldDescription id={hintId}>
        Ce antrenezi si ce cauti la un partener. {bio.length} din 500 de caractere.
      </FieldDescription>
    </Field>
  )
}
