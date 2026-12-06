import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description?: ReactNode
  /** The one next step, e.g. a button "Cauta in 3 km". */
  action?: ReactNode
}

/** A data view with nothing to show: what happened plus one next action. */
export function EmptyState({ icon: Icon, title, description, action }: Readonly<EmptyStateProps>) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card p-6 text-center">
      <Icon aria-hidden="true" className="size-8 text-muted-foreground" />
      <div>
        <p className="text-lg font-semibold">{title}</p>
        {description ? <p className="mt-1 text-base text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}
