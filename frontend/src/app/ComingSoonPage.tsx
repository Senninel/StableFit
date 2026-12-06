import { HourglassIcon } from 'lucide-react'
import { Link } from 'react-router'

import { PageHeader } from '@/shared/components/PageHeader'
import { buttonVariants } from '@/shared/ui/button'

/** Placeholder for sections whose Blazor page has not been migrated yet. */
export function ComingSoonPage({ title }: Readonly<{ title: string }>) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={title} />
      <section className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-8 text-center">
        <HourglassIcon aria-hidden="true" className="size-8 text-muted-foreground" />
        <div>
          <h2 className="text-xl font-semibold">In curand</h2>
          <p className="mt-1 text-base text-muted-foreground">
            Lucram la aceasta sectiune. Pana atunci, vezi restul aplicatiei.
          </p>
        </div>
        <Link to="/" className={buttonVariants({ variant: 'outline' })}>
          Inapoi la Acasa
        </Link>
      </section>
    </div>
  )
}
