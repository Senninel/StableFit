import { CircleAlertIcon } from 'lucide-react'

import { Alert, AlertDescription } from '@/shared/ui/alert'

/** Form-level error (not tied to one field): icon + text, never colour alone. */
export function FormAlert({ message }: Readonly<{ message: string }>) {
  return (
    <Alert variant="destructive" className="border-destructive/50 px-3 py-2.5">
      <CircleAlertIcon aria-hidden="true" />
      <AlertDescription className="text-base text-destructive">{message}</AlertDescription>
    </Alert>
  )
}
