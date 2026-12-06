import { CircleAlertIcon } from 'lucide-react'

export interface SummaryError {
  /** id of the input (or first chip) to focus */
  targetId: string
  message: string
}

/**
 * Error list at the top of a long form, shown after a failed submit. Each item moves focus to
 * its field. Icon + text, never colour alone.
 */
export function ErrorSummary({ errors }: Readonly<{ errors: readonly SummaryError[] }>) {
  if (errors.length === 0) return null
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/50 bg-destructive/5 p-4 text-base"
    >
      <p className="flex items-center gap-2 font-semibold text-destructive">
        <CircleAlertIcon aria-hidden="true" className="size-5 shrink-0" />
        {errors.length === 1 ? 'Corecteaza campul de mai jos:' : 'Corecteaza campurile de mai jos:'}
      </p>
      <ul className="mt-2 flex flex-col gap-1 pl-7">
        {errors.map((e) => (
          <li key={e.targetId}>
            <a
              href={`#${e.targetId}`}
              className="inline-flex min-h-11 items-center text-foreground underline underline-offset-4 hover:text-primary-tint"
              onClick={(event) => {
                event.preventDefault()
                document.getElementById(e.targetId)?.focus()
              }}
            >
              {e.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
