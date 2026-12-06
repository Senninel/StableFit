import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

import { Button } from '@/shared/ui/button'

import { addDays, dayLabel, parseIsoDate } from '../lib/date'

interface DayNavigatorProps {
  /** The day shown, local yyyy-MM-dd (never after today). */
  date: string
  /** Today, local yyyy-MM-dd. */
  today: string
  onChange: (date: string) => void
}

/**
 * ‹ day › for one-day steps, and the day's title opens the browser's own date picker to jump
 * further. The diary only goes back in time: › stops at today and the picker's max is today.
 */
export function DayNavigator({ date, today, onChange }: Readonly<DayNavigatorProps>) {
  const label = dayLabel(date, today)
  const isToday = date >= today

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

      <DayPicker date={date} today={today} label={label} onChange={onChange} />

      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Ziua urmatoare"
        disabled={isToday}
        // Stays focusable on today, so keyboard focus is not lost after the last step.
        focusableWhenDisabled
        className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
        onClick={() => onChange(addDays(date, 1))}
      >
        <ChevronRightIcon aria-hidden="true" className="size-5" />
      </Button>
    </nav>
  )
}

/**
 * The visible title with a transparent <input type="date"> laid over it: a tap on a phone
 * opens the native picker; a click on a computer opens it through showPicker(); the keyboard
 * can type a date into the focused input. The title itself is announced when the day changes.
 */
function DayPicker({
  date,
  today,
  label,
  onChange,
}: Readonly<{
  date: string
  today: string
  label: ReturnType<typeof dayLabel>
  onChange: (date: string) => void
}>) {
  const title = label.relative ?? capitalise(label.date.split(',')[0] ?? label.date)

  return (
    <div className="relative min-w-0 flex-1 rounded-lg has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50">
      <output aria-live="polite" className="block text-center">
        <span className="flex items-center justify-center gap-1.5 font-heading text-2xl leading-tight font-semibold">
          {title}
          <CalendarDaysIcon aria-hidden="true" className="size-4 text-muted-foreground" />
        </span>
        <span className="block text-sm text-muted-foreground">{label.date}</span>
      </output>
      <input
        type="date"
        aria-label={`Alege data din calendar. Ziua aleasa: ${label.date}`}
        value={date}
        max={today}
        required
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        onClick={(event) => openPicker(event.currentTarget)}
        onChange={(event) => {
          const picked = event.target.value
          // Cleared, invalid or (where the picker ignores max) in the future: keep the day.
          if (!parseIsoDate(picked) || picked > today) return
          onChange(picked)
        }}
      />
    </div>
  )
}

/** Opens the picker where clicking the field alone does not (desktop browsers). */
function openPicker(input: HTMLInputElement) {
  try {
    input.showPicker()
  } catch {
    // Not supported, or not allowed right now: the input stays focused for typing.
  }
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
