import { UtensilsCrossedIcon } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router'

import type { MealType, NutritionEntryDto } from '@/api/generated/model'
import { EmptyState } from '@/shared/components/EmptyState'
import { ErrorState } from '@/shared/components/ErrorState'
import { PageHeader } from '@/shared/components/PageHeader'
import { useMyProfile } from '@/shared/hooks/useMyProfile'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

import { AddFoodSheet } from '../components/AddFoodSheet'
import { DailySummary, type TargetState } from '../components/DailySummary'
import { DayNavigator } from '../components/DayNavigator'
import { MealCard } from '../components/MealCard'
import { useDeleteEntry, useDiary } from '../hooks/useDiary'
import { dayLabel, parseIsoDate, todayIsoDate } from '../lib/date'
import { diaryErrorMessage } from '../lib/errors'
import { entriesOf, MEALS, suggestedMeal, sumTotals } from '../lib/summary'

/**
 * The day shown, kept in the URL (/nutrition?date=2026-12-05) so a reload or a shared link
 * opens the same day. Changing day replaces the history entry, so Back leaves the page instead
 * of walking through every day visited. No, an invalid or a future date means today, in local
 * time (the diary only records what was eaten). yyyy-MM-dd strings compare like dates.
 */
function useSelectedDate() {
  const [params, setParams] = useSearchParams()
  const today = todayIsoDate()
  const fromUrl = params.get('date')
  const date = fromUrl && parseIsoDate(fromUrl) && fromUrl <= today ? fromUrl : today
  const setDate = (next: string) =>
    setParams(next === today ? {} : { date: next }, { replace: true })
  return { date, today, setDate }
}

export default function NutritionPage() {
  const { date, today, setDate } = useSelectedDate()
  // null = sheet closed; otherwise the meal preselected in it (null = the user must choose).
  const [adding, setAdding] = useState<{ meal: MealType | null } | null>(null)
  const label = dayLabel(date, today)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title="Nutritie" description="Ce ai mancat azi, pe mese." />
      <DayNavigator date={date} today={today} onChange={setDate} />
      <Diary
        date={date}
        onAdd={(meal) => setAdding({ meal })}
        // On today the hour says which meal it probably is; on another day it says nothing.
        onAddFirst={() =>
          setAdding({ meal: date === today ? suggestedMeal(new Date().getHours()) : null })
        }
      />
      <AddFoodSheet
        open={adding !== null}
        initialMeal={adding?.meal ?? null}
        date={date}
        dateText={label.date}
        onClose={() => setAdding(null)}
      />
    </div>
  )
}

function Diary({
  date,
  onAdd,
  onAddFirst,
}: Readonly<{ date: string; onAdd: (meal: MealType) => void; onAddFirst: () => void }>) {
  const diary = useDiary(date)
  const profile = useMyProfile()
  const deleteEntry = useDeleteEntry()

  if (diary.isPending) return <DiarySkeleton />
  if (diary.isError) {
    return (
      <ErrorState
        title="Jurnalul nu s-a incarcat"
        message={diaryErrorMessage(diary.error)}
        onRetry={() => void diary.refetch()}
      />
    )
  }

  const entries: NutritionEntryDto[] = diary.data
  return (
    <>
      <DailySummary totals={sumTotals(entries)} target={targetState(profile)} />
      {entries.length === 0 ? (
        <EmptyState
          icon={UtensilsCrossedIcon}
          title="Nimic notat in aceasta zi"
          description="Adauga ce ai mancat ca sa vezi caloriile si macronutrientii."
          action={
            <Button type="button" onClick={onAddFirst}>
              Adauga primul aliment
            </Button>
          }
        />
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        {MEALS.map((meal) => (
          <MealCard
            key={meal.type}
            meal={meal.type}
            label={meal.label}
            entries={entriesOf(entries, meal.type)}
            onAdd={onAdd}
            onDelete={(entry) => void deleteEntry(entry)}
          />
        ))}
      </div>
    </>
  )
}

function targetState(profile: ReturnType<typeof useMyProfile>): TargetState {
  if (profile.isPending) return { status: 'loading' }
  if (profile.isError) return { status: 'error' }
  return { status: 'ready', target: profile.data.dailyCalorieTarget }
}

function DiarySkeleton() {
  return (
    <div aria-busy="true" aria-label="Se incarca jurnalul" className="flex flex-col gap-4">
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:p-5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-12 w-40" />
        <Skeleton className="h-2.5 w-full" />
        <div className="grid grid-cols-3 gap-2">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {MEALS.map((meal) => (
          <div
            key={meal.type}
            className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
          >
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-11 w-40" />
          </div>
        ))}
      </div>
    </div>
  )
}
