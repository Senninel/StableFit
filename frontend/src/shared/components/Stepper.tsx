import { MinusIcon, PlusIcon } from 'lucide-react'

import { Button } from '@/shared/ui/button'

interface StepperProps {
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step: number
  /** Text shown for the value, e.g. "2 km". */
  format: (value: number) => string
  /** Accessible name of the whole control, e.g. "Raza de cautare". */
  label: string
  /** Names of the buttons for screen readers, e.g. "Scade raza". */
  decreaseLabel: string
  increaseLabel: string
  id?: string
}

/**
 * − / value / + with 48px buttons: easier than a slider on a phone, and each tap is one
 * clear step. The value sits in a polite live region so screen readers hear the new value.
 * A button turns off at its end of the range (aria-disabled, still focusable).
 */
export function Stepper({
  value,
  onChange,
  min,
  max,
  step,
  format,
  label,
  decreaseLabel,
  increaseLabel,
  id,
}: Readonly<StepperProps>) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v))

  return (
    // <fieldset> has the implicit role "group"; min-w-0 undoes its browser min-width.
    <fieldset aria-label={label} id={id} className="flex min-w-0 items-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        aria-label={decreaseLabel}
        disabled={value <= min}
        // Stays focusable at the end of the range, so keyboard focus is not lost.
        focusableWhenDisabled
        className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
        onClick={() => onChange(clamp(value - step))}
      >
        <MinusIcon aria-hidden="true" className="size-5" />
      </Button>
      <output
        aria-live="polite"
        className="min-w-24 text-center font-heading text-3xl font-semibold tabular-nums"
      >
        {format(value)}
      </output>
      <Button
        type="button"
        variant="outline"
        size="icon-lg"
        aria-label={increaseLabel}
        disabled={value >= max}
        // Stays focusable at the end of the range, so keyboard focus is not lost.
        focusableWhenDisabled
        className="aria-disabled:pointer-events-none aria-disabled:opacity-50"
        onClick={() => onChange(clamp(value + step))}
      >
        <PlusIcon aria-hidden="true" className="size-5" />
      </Button>
    </fieldset>
  )
}
