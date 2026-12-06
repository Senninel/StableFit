import { Link } from 'react-router'

import { cn } from '@/shared/lib/utils'

/** The StableFit wordmark, linking home. 44px tall touch target with a visible focus ring. */
export function Logo({ className }: Readonly<{ className?: string }>) {
  return (
    <Link
      to="/"
      aria-label="StableFit, pagina principala"
      className={cn(
        '-mx-1 inline-flex min-h-11 items-center rounded-md px-1 font-heading text-2xl font-bold tracking-wide uppercase outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      Stable<span className="text-primary-tint">Fit</span>
    </Link>
  )
}
