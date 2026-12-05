import type { ReactNode } from 'react'

import { Button } from '@/shared/ui/button'
import { Spinner } from '@/shared/ui/spinner'

interface SubmitButtonProps {
  busy: boolean
  busyLabel: string
  children: ReactNode
}

/** Never disabled before submit; while busy it shows a spinner and the form blocks double submits. */
export function SubmitButton({ busy, busyLabel, children }: SubmitButtonProps) {
  return (
    <Button type="submit" size="lg" className="w-full" aria-busy={busy}>
      {busy ? (
        <>
          <Spinner aria-hidden="true" className="size-5" />
          {busyLabel}
        </>
      ) : (
        children
      )}
    </Button>
  )
}
