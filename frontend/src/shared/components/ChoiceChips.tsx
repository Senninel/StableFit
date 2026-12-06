import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { CheckIcon, type LucideIcon } from 'lucide-react'
import type { Ref } from 'react'

import { cn } from '@/shared/lib/utils'

export interface ChipOption<T extends number> {
  value: T
  label: string
  /** Shorter text for tight rows (e.g. "L" for Luni); the full label stays the accessible name. */
  short?: string
  description?: string
  icon?: LucideIcon
}

interface ChoiceChipsProps<T extends number> {
  options: readonly ChipOption<T>[]
  value: readonly T[]
  onChange: (value: T[]) => void
  /** Several chips can be on at once (week days). Otherwise exactly one stays selected. */
  multiple?: boolean
  /** `cards` puts icon, label and description on a full-width row (onboarding goal). */
  variant?: 'chips' | 'cards' | 'days'
  invalid?: boolean
  'aria-labelledby': string
  'aria-describedby'?: string
  /** Receives the first chip, so the form can focus the group on an error. */
  firstChipRef?: Ref<HTMLButtonElement>
  onBlur?: () => void
}

/**
 * Chips for a few fixed options (Base UI ToggleGroup: each chip is a button with
 * `aria-pressed`, arrow keys move between them). Every selected chip shows a check icon as
 * well as the crimson fill, so the state never depends on colour alone.
 */
export function ChoiceChips<T extends number>({
  options,
  value,
  onChange,
  multiple = false,
  variant = 'chips',
  invalid = false,
  firstChipRef,
  onBlur,
  ...aria
}: Readonly<ChoiceChipsProps<T>>) {
  const byKey = new Map(options.map((o) => [String(o.value), o.value]))

  return (
    <ToggleGroup
      multiple={multiple}
      value={value.map(String)}
      onValueChange={(next) => {
        const values = next.map((k) => byKey.get(k)).filter((v): v is T => v !== undefined)
        // Single choice: ignore a click that would leave nothing selected.
        if (!multiple && values.length === 0) return
        onChange(values)
      }}
      aria-invalid={invalid || undefined}
      onBlur={onBlur}
      className={cn(
        variant === 'cards' && 'flex flex-col gap-2',
        variant === 'chips' && 'flex flex-wrap gap-2',
        variant === 'days' && 'grid grid-cols-7 gap-1.5 sm:flex sm:flex-wrap sm:gap-2',
      )}
      {...aria}
    >
      {options.map((option, index) => (
        <Toggle
          key={option.value}
          value={String(option.value)}
          ref={index === 0 ? firstChipRef : undefined}
          aria-label={option.short ? option.label : undefined}
          className={cn(
            'group/chip flex min-h-11 items-center gap-2 rounded-lg border text-base font-medium transition-colors duration-100 outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50',
            'border-input bg-transparent text-foreground hover:bg-muted dark:bg-input/30',
            // The dark: variants repeat the fill: dark:bg-input/30 above would otherwise win.
            'data-[pressed]:border-primary data-[pressed]:bg-primary data-[pressed]:text-primary-foreground data-[pressed]:hover:bg-primary/90 dark:data-[pressed]:bg-primary dark:data-[pressed]:hover:bg-primary/90',
            invalid && 'border-destructive',
            variant === 'cards' && 'w-full px-4 py-3 text-left',
            variant === 'chips' && 'px-4',
            variant === 'days' && 'min-w-11 justify-center gap-0.5 px-0 sm:gap-2 sm:px-4',
          )}
        >
          <LeadingMark variant={variant} icon={option.icon} />
          <ChipText variant={variant} option={option} />
          {variant === 'cards' ? (
            <CheckIcon
              aria-hidden="true"
              className="invisible size-5 shrink-0 group-data-[pressed]/chip:visible"
            />
          ) : null}
        </Toggle>
      ))}
    </ToggleGroup>
  )
}

type Variant = NonNullable<ChoiceChipsProps<number>['variant']>

/**
 * Before the text. Cards: their icon (the check sits on the right). Chips with an icon: the
 * check takes the icon's place when selected, so the chip keeps its width. Chips without an
 * icon: a check that only shows when selected.
 */
function LeadingMark({ variant, icon: Icon }: Readonly<{ variant: Variant; icon?: LucideIcon }>) {
  if (variant === 'cards') {
    return Icon ? <Icon aria-hidden="true" className="size-6 shrink-0 opacity-90" /> : null
  }
  if (Icon) {
    return (
      <>
        <Icon
          aria-hidden="true"
          className="size-5 shrink-0 opacity-90 group-data-[pressed]/chip:hidden"
        />
        <CheckIcon
          aria-hidden="true"
          className="hidden size-5 shrink-0 group-data-[pressed]/chip:block"
        />
      </>
    )
  }
  return (
    <CheckIcon
      aria-hidden="true"
      className={cn(
        'hidden shrink-0 group-data-[pressed]/chip:block',
        variant === 'days' ? 'size-3.5 sm:size-4' : 'size-4',
      )}
    />
  )
}

/** Cards: label plus description. Chips with a short form: short on phones, full label from sm. */
function ChipText({ variant, option }: Readonly<{ variant: Variant; option: ChipOption<number> }>) {
  if (variant === 'cards') {
    return (
      <span className="flex min-w-0 flex-1 flex-col">
        <span>{option.label}</span>
        {option.description ? (
          <span className="text-sm font-normal opacity-80">{option.description}</span>
        ) : null}
      </span>
    )
  }
  if (option.short) {
    return (
      <>
        <span aria-hidden="true" className="sm:hidden">
          {option.short}
        </span>
        <span aria-hidden="true" className="hidden sm:inline">
          {option.label}
        </span>
      </>
    )
  }
  return option.label
}
