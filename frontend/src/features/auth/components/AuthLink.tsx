import type { ReactNode } from 'react'
import { Link } from 'react-router'

export function AuthLink({ to, children }: Readonly<{ to: string; children: ReactNode }>) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center rounded-md px-1 font-medium text-primary-tint underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  )
}
