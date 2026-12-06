import { CalendarClockIcon } from 'lucide-react'

import { QUOTA_MESSAGE } from '../lib/errors'

/**
 * Spoonacular's free daily quota is used up. Not an ErrorState with "Reincearca": retrying
 * cannot help before tomorrow, so the message says when it will work again instead.
 */
export function QuotaNotice() {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-center"
    >
      <CalendarClockIcon aria-hidden="true" className="size-8 text-warning" />
      <div>
        <p className="text-lg font-semibold">Limita zilnica atinsa</p>
        <p className="mt-1 text-base text-muted-foreground">{QUOTA_MESSAGE}</p>
      </div>
    </div>
  )
}
