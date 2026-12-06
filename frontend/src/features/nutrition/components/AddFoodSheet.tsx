import { XIcon } from 'lucide-react'
import { useState } from 'react'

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

import { mealLabel } from '../lib/summary'
import { FoodDetails } from './FoodDetails'
import { FoodSearch } from './FoodSearch'

interface AddFoodSheetProps {
  /** The meal to add to; null = closed. */
  meal: MealType | null
  /** The diary day, local yyyy-MM-dd. */
  date: string
  /** The day as shown to the user, e.g. "duminica, 6 decembrie". */
  dateText: string
  onClose: () => void
}

/**
 * "Add food" as a bottom sheet on phones and a dialog from the md breakpoint. Both hold the
 * same two steps (search, then amount); the content mounts fresh each time the sheet opens.
 */
export function AddFoodSheet({ meal, date, dateText, onClose }: Readonly<AddFoodSheetProps>) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  // Keeps the title while the sheet plays its closing animation (meal is already null then).
  const [shownMeal, setShownMeal] = useState(meal)
  if (meal !== null && meal !== shownMeal) setShownMeal(meal)

  const open = meal !== null
  const title = shownMeal === null ? '' : `Adauga la ${mealLabel(shownMeal)}`
  const onOpenChange = (next: boolean) => {
    if (!next) onClose()
  }
  const body =
    meal === null ? null : <AddFoodSteps key={meal} meal={meal} date={date} onDone={onClose} />

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-lg">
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
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {body}
        </div>
      </DrawerContent>
    </Drawer>
  )
}

function AddFoodSteps({
  meal,
  date,
  onDone,
}: Readonly<{ meal: MealType; date: string; onDone: () => void }>) {
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<FoodSearchResultDto | null>(null)

  if (picked) {
    return (
      <FoodDetails
        food={picked}
        meal={meal}
        date={date}
        onBack={() => setPicked(null)}
        onAdded={onDone}
      />
    )
  }
  return <FoodSearch query={query} onQueryChange={setQuery} onPick={setPicked} />
}
