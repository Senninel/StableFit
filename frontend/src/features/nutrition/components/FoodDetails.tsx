import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronLeftIcon, CircleAlertIcon } from 'lucide-react'
import { useRef } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { isApiError } from '@/api/client'
import type { FoodNutritionDto, FoodSearchResultDto, MealType } from '@/api/generated/model'
import { ErrorState } from '@/shared/components/ErrorState'
import { Button } from '@/shared/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field'
import { Input } from '@/shared/ui/input'
import { Skeleton } from '@/shared/ui/skeleton'
import { Spinner } from '@/shared/ui/spinner'

import { useAddEntry } from '../hooks/useDiary'
import { useFoodNutrition } from '../hooks/useFood'
import { foodErrorMessage, isQuotaExceeded } from '../lib/errors'
import { MACROS } from '../lib/macros'
import { displayFoodName, formatGrams, formatKcal, mealLabel } from '../lib/summary'
import {
  type AddFoodValues,
  addFoodSchema,
  CALORIES_MAX,
  DESCRIPTION_MAX,
  parseGrams,
} from '../schema'
import { QuotaNotice } from './QuotaNotice'

interface FoodDetailsProps {
  food: FoodSearchResultDto
  /** The meal chosen in the sheet; null = none chosen yet (Add then asks for one). */
  meal: MealType | null
  /** The diary day, local yyyy-MM-dd. */
  date: string
  onBack: () => void
  onAdded: () => void
  onMealMissing: () => void
}

/** Step 2 of adding food: choose the amount, see its values, add it to the meal. */
export function FoodDetails({
  food,
  meal,
  date,
  onBack,
  onAdded,
  onMealMissing,
}: Readonly<FoodDetailsProps>) {
  const addEntry = useAddEntry()
  const busy = useRef(false)
  const form = useForm<AddFoodValues>({
    resolver: zodResolver(addFoodSchema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: { grams: '100', servingDescription: '' },
  })
  const { errors, isSubmitting } = form.formState
  const grams = parseGrams(useWatch({ control: form.control, name: 'grams' }))
  const { food: nutrition, isStale } = useFoodNutrition(food.spoonacularId, grams)
  const values = nutrition.data
  const tooManyCalories = !isStale && values !== undefined && values.calories > CALORIES_MAX
  const label = meal === null ? null : mealLabel(meal)

  const onValid = async ({ grams: typed, servingDescription }: AddFoodValues) => {
    // The values shown must be those of the amount typed: never add 100 g values as 250 g.
    if (busy.current || isStale || !values || tooManyCalories) return
    if (meal === null || label === null) {
      onMealMissing()
      return
    }
    busy.current = true
    try {
      await addEntry({
        mealType: meal,
        foodName: values.name || food.name,
        calories: values.calories,
        proteinGrams: values.proteinGrams,
        carbGrams: values.carbGrams,
        fatGrams: values.fatGrams,
        servingDescription: servingDescription || `${typed} g`,
        date,
      })
      toast.success(`Adaugat la ${label}.`, {
        description: displayFoodName(values.name || food.name),
      })
      onAdded()
    } catch (error) {
      const message = isApiError(error) ? descriptionError(error.problem?.errors) : null
      if (message) form.setError('servingDescription', { type: 'server', message })
      else toast.error('Nu am putut adauga alimentul. Incearca din nou.')
    } finally {
      busy.current = false
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => void form.handleSubmit(onValid)(event)}
      className="flex flex-col gap-5"
    >
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Inapoi la cautare"
          onClick={onBack}
        >
          <ChevronLeftIcon aria-hidden="true" className="size-5" />
        </Button>
        <h3 className="min-w-0 flex-1 text-xl font-semibold break-words">
          {displayFoodName(food.name)}
        </h3>
      </div>

      <Field data-invalid={!!errors.grams}>
        <FieldLabel htmlFor="food-grams">Cantitate (g)</FieldLabel>
        <Input
          id="food-grams"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          aria-invalid={!!errors.grams}
          aria-describedby={errors.grams ? 'food-grams-error' : 'food-grams-hint'}
          {...form.register('grams')}
        />
        {errors.grams ? (
          <FieldError id="food-grams-error" errors={[errors.grams]} />
        ) : (
          <FieldDescription id="food-grams-hint">Intre 1 si 5000 g.</FieldDescription>
        )}
      </Field>

      <NutritionValues nutrition={nutrition} isStale={isStale} hasAmount={grams !== null} />

      {tooManyCalories ? (
        <p role="alert" className="flex items-start gap-2 text-base text-destructive">
          <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />O singura intrare
          poate avea cel mult 10.000 kcal. Micsoreaza cantitatea.
        </p>
      ) : null}

      <Field data-invalid={!!errors.servingDescription}>
        <FieldLabel htmlFor="food-description">Descriere (optional)</FieldLabel>
        <Input
          id="food-description"
          autoComplete="off"
          maxLength={DESCRIPTION_MAX}
          aria-invalid={!!errors.servingDescription}
          aria-describedby={
            errors.servingDescription ? 'food-description-error' : 'food-description-hint'
          }
          {...form.register('servingDescription')}
        />
        {errors.servingDescription ? (
          <FieldError id="food-description-error" errors={[errors.servingDescription]} />
        ) : (
          <FieldDescription id="food-description-hint">
            De exemplu &quot;1 cana&quot;. Daca o lasi goala, scriem cantitatea in grame.
          </FieldDescription>
        )}
      </Field>

      {/* Without values there is nothing to add: the error above says why and how to go on. */}
      {nutrition.isError && !nutrition.isFetching ? null : (
        <AddButton label={label} saving={isSubmitting} calculating={grams !== null && isStale} />
      )}
    </form>
  )
}

/**
 * Disabled while the values of the typed amount load (so Enter and taps visibly do nothing),
 * busy while saving. Sticky at the bottom of the scrolling sheet, so it stays reachable while
 * the amount is typed with the keyboard open.
 */
function AddButton({
  label,
  saving,
  calculating,
}: Readonly<{ label: string | null; saving: boolean; calculating: boolean }>) {
  let text = label === null ? 'Adauga aliment' : `Adauga la ${label}`
  if (saving) text = 'Se adauga...'
  else if (calculating) text = 'Se calculeaza valorile...'
  const busy = saving || calculating
  return (
    <div className="sticky -bottom-4 z-10 -mx-4 -mb-4 bg-popover px-4 pt-2 pb-4">
      <Button type="submit" size="lg" className="w-full" aria-busy={busy} disabled={calculating}>
        {busy ? <Spinner aria-hidden="true" /> : null}
        {text}
      </Button>
    </div>
  )
}

function NutritionValues({
  nutrition,
  isStale,
  hasAmount,
}: Readonly<{
  nutrition: ReturnType<typeof useFoodNutrition>['food']
  isStale: boolean
  hasAmount: boolean
}>) {
  if (nutrition.isError && !nutrition.isFetching) {
    if (isQuotaExceeded(nutrition.error)) return <QuotaNotice />
    return (
      <ErrorState
        title="Nu am putut incarca valorile"
        message={foodErrorMessage(nutrition.error)}
        onRetry={() => void nutrition.refetch()}
      />
    )
  }

  const values = nutrition.data
  if (!values) {
    if (!hasAmount) return null
    return (
      <Skeleton
        className="h-24 w-full"
        aria-busy="true"
        aria-label="Se incarca valorile nutritionale"
      />
    )
  }

  return <ValuesTable values={values} isStale={isStale} />
}

function ValuesTable({
  values,
  isStale,
}: Readonly<{ values: FoodNutritionDto; isStale: boolean }>) {
  const amounts = { protein: values.proteinGrams, carbs: values.carbGrams, fat: values.fatGrams }
  return (
    <section
      aria-label="Valori nutritionale"
      aria-busy={isStale}
      className={`rounded-xl border border-border p-4 transition-opacity ${isStale ? 'opacity-60' : ''}`}
    >
      <p className="flex items-baseline gap-2">
        <span className="font-heading text-3xl font-bold tabular-nums">
          {formatKcal(values.calories)}
        </span>
      </p>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-base tabular-nums">
        {MACROS.map((macro) => (
          <Macro
            key={macro.key}
            label={macro.label}
            value={amounts[macro.key]}
            color={macro.color}
          />
        ))}
      </dl>
    </section>
  )
}

function Macro({ label, value, color }: Readonly<{ label: string; value: number; color: string }>) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex items-center gap-1.5 font-medium">
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        {formatGrams(value)}
      </dd>
    </div>
  )
}

/** The server's message for ServingDescription (ValidationProblemDetails keys are PascalCase). */
function descriptionError(errors: Record<string, string[]> | null | undefined): string | null {
  if (!errors) return null
  const entry = Object.entries(errors).find(([key]) => key.toLowerCase() === 'servingdescription')
  return entry ? `Descrierea poate avea cel mult ${DESCRIPTION_MAX} de caractere.` : null
}
