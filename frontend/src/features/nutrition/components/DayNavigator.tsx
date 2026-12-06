import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

import { Button } from '@/shared/ui/button'

import { addDays, dayLabel } from '../lib/date'

interface DayNavigatorProps {
  /** The day shown, local yyyy-MM-dd. */
  date: string
  /** Today, local yyyy-MM-dd. */
  today: string
  onChange: (date: string) => void
}

/** ‹ day › plus "Azi" when another day is shown. The day's name is announced when it changes. */
export function DayNavigator({ date, today, onChange }: Readonly<DayNavigatorProps>) {
  const label = dayLabel(date, today)

  return (
    <nav aria-label="Alege ziua" className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Ziua anterioara"
        onClick={() => onChange(addDays(date, -1))}
      >
        <ChevronLeftIcon aria-hidden="true" className="size-5" />
      </Button>

      <output aria-live="polite" className="min-w-0 flex-1 text-center">
        <span className="block font-heading text-2xl leading-tight font-semibold">
          {label.relative ?? capitalise(label.date.split(',')[0] ?? label.date)}
        </span>
        <span className="block text-sm text-muted-foreground">{label.date}</span>
      </output>

      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Ziua urmatoare"
        onClick={() => onChange(addDays(date, 1))}
      >
        <ChevronRightIcon aria-hidden="true" className="size-5" />
      </Button>

      {date === today ? null : (
        <Button type="button" variant="ghost" onClick={() => onChange(today)}>
          Azi
        </Button>
      )}
    </nav>
  )
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
