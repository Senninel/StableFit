import { XIcon } from 'lucide-react'
import { type Ref, useRef, useState } from 'react'

import type { FoodSearchResultDto, MealType } from '@/api/generated/model'
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer'

import { ChoiceChips } from '@/shared/components/ChoiceChips'
import { Field, FieldError, FieldTitle } from '@/shared/ui/field'

import { MEALS } from '../lib/summary'
import { FoodDetails } from './FoodDetails'
import { FoodSearch } from './FoodSearch'

interface AddFoodSheetProps {
  open: boolean
  /** The meal preselected when the sheet opens; null = the user must choose one. */
  initialMeal: MealType | null
  /** The diary day, local yyyy-MM-dd. */
  date: string
  /** The day as shown to the user, e.g. "duminica, 6 decembrie". */
  dateText: string
  onClose: () => void
}

/**
 * "Add food" as a bottom sheet on phones and a dialog from the md breakpoint. Both hold the
 * same content (meal chips, then search, then amount); it mounts fresh each time the sheet opens.
 */
export function AddFoodSheet({
  open,
  initialMeal,
  date,
  dateText,
  onClose,
}: Readonly<AddFoodSheetProps>) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const title = 'Adauga aliment'
  const onOpenChange = (next: boolean) => {
    if (!next) onClose()
  }
  const body = open ? <AddFoodSteps initialMeal={initialMeal} date={date} onDone={onClose} /> : null

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85dvh] scroll-pt-28 scroll-pb-24 overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold">{title}</DialogTitle>
            <DialogDescription className="text-base">{dateText}</DialogDescription>
          </DialogHeader>
          {body}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent>
        <DrawerHeader className="flex-row items-start justify-between gap-2 group-data-[swipe-axis=y]/drawer-popup:text-left">
          <div className="min-w-0">
            <DrawerTitle className="text-2xl font-semibold">{title}</DrawerTitle>
            <DrawerDescription className="text-base">{dateText}</DrawerDescription>
          </div>
          <DrawerClose
            render={<Button type="button" variant="ghost" size="icon" aria-label="Inchide" />}
          >
            <XIcon aria-hidden="true" className="size-5" />
          </DrawerClose>
        </DrawerHeader>
        {/* scroll-padding: a focused field scrolls to between the sticky meal chips and Add. */}
        <div className="min-h-0 flex-1 scroll-pt-28 scroll-pb-24 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {body}
        </div>
      </DrawerContent>
    </Drawer>
  )
}

function AddFoodSteps({
  initialMeal,
  date,
  onDone,
}: Readonly<{ initialMeal: MealType | null; date: string; onDone: () => void }>) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<FoodSearchResultDto | null>(null)
  const [meal, setMeal] = useState(initialMeal)
  const [mealMissing, setMealMissing] = useState(false)
  const firstChip = useRef<HTMLButtonElement>(null)

  return (
    <div className="flex flex-col gap-5">
      <MealPicker
        meal={meal}
        missing={mealMissing}
        firstChipRef={firstChip}
        onChange={(next) => {
          setMeal(next)
          setMealMissing(false)
        }}
      />
      {picked ? (
        <FoodDetails
          food={picked}
          meal={meal}
          date={date}
          onBack={() => setPicked(null)}
          onAdded={onDone}
          onMealMissing={() => {
            setMealMissing(true)
            firstChip.current?.focus()
          }}
        />
      ) : (
        <FoodSearch query={query} onQueryChange={setQuery} onPick={setPicked} />
      )}
    </div>
  )
}

const MEAL_OPTIONS = MEALS.map((m) => ({ value: m.type, label: m.label }))

/**
 * Which meal the food goes to: always visible and changeable. Sticky at the top of the
 * scrolling sheet, so it stays in view while the amount is typed with the keyboard open.
 */
function MealPicker({
  meal,
  missing,
  firstChipRef,
  onChange,
}: Readonly<{
  meal: MealType | null
  missing: boolean
  firstChipRef: Ref<HTMLButtonElement>
  onChange: (meal: MealType) => void
}>) {
  return (
    <Field
      data-invalid={missing}
      // w-auto! undoes Field's w-full, so the negative margins widen the sticky band to the sheet's
      // edges. Slightly narrower chips and gaps keep the four meals (and the selected one's check
      // mark) on one row at 390 px.
      className="sticky -top-4 z-10 -mx-4 -mt-4 w-auto! gap-2 bg-popover px-4 pt-4 pb-2 [&_[role=group]]:gap-1.5 [&_button]:px-3"
    >
      <FieldTitle id="meal-picker-label">Masa</FieldTitle>
      <ChoiceChips
        options={MEAL_OPTIONS}
        value={meal === null ? [] : [meal]}
        onChange={([next]) => {
          if (next !== undefined) onChange(next)
        }}
        invalid={missing}
        aria-labelledby="meal-picker-label"
        aria-describedby={missing ? 'meal-picker-error' : undefined}
        firstChipRef={firstChipRef}
      />
      {missing ? (
        <FieldError
          id="meal-picker-error"
          errors={[{ message: 'Alege masa la care adaugi alimentul.' }]}
        />
      ) : null}
    </Field>
  )
}
