import { TriangleAlertIcon } from 'lucide-react'
import { Link } from 'react-router'

import { buttonVariants } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'

import {
  calorieProgress,
  formatGrams,
  formatKcal,
  formatKcalNumber,
  type Totals,
} from '../lib/summary'

/** Where the daily kcal target stands: still loading, failed, or loaded (maybe without one). */
export type TargetState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; target: number | null | undefined }

interface DailySummaryProps {
  totals: Totals
  target: TargetState
}

// Fixed macro colours from the design system (the same in both themes).
const MACROS = [
  { key: 'protein', label: 'Proteine', color: '#60a5fa' },
  { key: 'carbs', label: 'Carbohidrati', color: '#c084fc' },
  { key: 'fat', label: 'Grasimi', color: '#f472b6' },
] as const

/** Calories eaten vs the profile's daily target, what is left, and the macro totals. */
export function DailySummary({ totals, target }: Readonly<DailySummaryProps>) {
  return (
    <section
      aria-labelledby="summary-heading"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <h2 id="summary-heading" className="text-sm font-medium text-muted-foreground">
        Rezumatul zilei
      </h2>

      <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
        <p className="flex items-baseline gap-2">
          <span className="font-heading text-5xl leading-none font-bold tabular-nums">
            {formatKcalNumber(totals.calories)}
          </span>
          <span className="text-base text-muted-foreground">kcal consumate</span>
        </p>
      </div>

      <CalorieTarget eaten={totals.calories} target={target} />

      <dl className="grid grid-cols-3 gap-2 border-t border-border pt-4">
        {MACROS.map((macro) => (
          <div key={macro.key} className="min-w-0">
            <dt className="text-sm text-muted-foreground">{macro.label}</dt>
            <dd className="flex items-center gap-1.5 font-heading text-2xl font-semibold tabular-nums">
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: macro.color }}
              />
              {formatGrams(totals[macro.key])}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function CalorieTarget({ eaten, target }: Readonly<{ eaten: number; target: TargetState }>) {
  if (target.status === 'loading') {
    return (
      <Skeleton className="h-12 w-full" aria-busy="true" aria-label="Se incarca tinta zilnica" />
    )
  }
  if (target.status === 'error') {
    return (
      <p className="flex items-start gap-2 text-base text-muted-foreground">
        <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />
        Nu am putut incarca tinta ta zilnica. Jurnalul merge in continuare.
      </p>
    )
  }

  const progress = calorieProgress(eaten, target.target)
  if (!progress) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-base text-muted-foreground">
          Nu ai setat o tinta zilnica de calorii. Seteaz-o in profil ca sa vezi cat mai ai.
        </p>
        <Link to="/profile" className={buttonVariants({ variant: 'outline' })}>
          Seteaza tinta in profil
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div
        aria-hidden="true"
        className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
        data-testid="calorie-bar"
      >
        <div
          className="h-full origin-left rounded-full bg-primary-tint motion-safe:transition-transform motion-safe:duration-300"
          style={{ transform: `scaleX(${progress.fraction})` }}
        />
      </div>
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-base tabular-nums">
        <span className="text-muted-foreground">Tinta: {formatKcal(progress.target)}</span>
        {progress.over > 0 ? (
          <span className="flex items-center gap-1.5 font-medium">
            <TriangleAlertIcon aria-hidden="true" className="size-4 text-warning" />
            Peste tinta cu {formatKcal(progress.over)}
          </span>
        ) : (
          <span className="font-medium">Mai ai {formatKcal(progress.remaining)}</span>
        )}
      </div>
    </div>
  )
}
