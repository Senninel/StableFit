import { CircleAlertIcon, RotateCwIcon } from 'lucide-react'

import { Button } from '@/shared/ui/button'

interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
}

export function ErrorState({
  title = 'Ceva nu a mers',
  message,
  onRetry,
}: Readonly<ErrorStateProps>) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-6 text-center"
    >
      <CircleAlertIcon aria-hidden="true" className="size-8 text-destructive" />
      <div>
        <p className="text-lg font-semibold">{title}</p>
        <p className="mt-1 text-base text-muted-foreground">{message}</p>
      </div>
      {onRetry ? (
        <Button type="button" variant="outline" onClick={onRetry}>
          <RotateCwIcon aria-hidden="true" />
          Reincearca
        </Button>
      ) : null}
    </div>
  )
}
