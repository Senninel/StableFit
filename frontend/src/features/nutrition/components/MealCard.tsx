import { PlusIcon, Trash2Icon } from 'lucide-react'

import type { MealType, NutritionEntryDto } from '@/api/generated/model'
import { Button } from '@/shared/ui/button'

import { displayFoodName, formatKcal, sumTotals } from '../lib/summary'

interface MealCardProps {
  meal: MealType
  label: string
  entries: readonly NutritionEntryDto[]
  onAdd: (meal: MealType) => void
  onDelete: (entry: NutritionEntryDto) => void
}

/** One meal of the day: its foods, the kcal subtotal, delete per food and "Adauga aliment". */
export function MealCard({ meal, label, entries, onAdd, onDelete }: Readonly<MealCardProps>) {
  const headingId = `meal-${meal}-heading`
  const subtotal = sumTotals(entries).calories

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
    >
      <header className="flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-xl font-semibold">
          {label}
        </h2>
        <p className="text-base text-muted-foreground tabular-nums">{formatKcal(subtotal)}</p>
      </header>

      {entries.length === 0 ? (
        <p className="text-base text-muted-foreground">Nimic adaugat inca.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border">
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} onDelete={onDelete} />
          ))}
        </ul>
      )}

      <Button
        type="button"
        variant="outline"
        className="w-full sm:w-auto sm:self-start"
        aria-label={`Adauga aliment la ${label}`}
        onClick={() => onAdd(meal)}
      >
        <PlusIcon aria-hidden="true" />
        Adauga aliment
      </Button>
    </section>
  )
}

function EntryRow({
  entry,
  onDelete,
}: Readonly<{ entry: NutritionEntryDto; onDelete: (entry: NutritionEntryDto) => void }>) {
  const name = displayFoodName(entry.foodName)
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-base break-words">{name}</p>
        {entry.servingDescription ? (
          <p className="text-sm text-muted-foreground break-words">{entry.servingDescription}</p>
        ) : null}
      </div>
      <p className="shrink-0 text-base tabular-nums">{formatKcal(entry.calories)}</p>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Sterge ${name}`}
        onClick={() => onDelete(entry)}
      >
        <Trash2Icon aria-hidden="true" className="size-5" />
      </Button>
    </li>
  )
}
