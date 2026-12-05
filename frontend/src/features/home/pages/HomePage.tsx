import { LogOutIcon } from 'lucide-react'

import { PageHeader } from '@/shared/components/PageHeader'
import { ThemeToggle } from '@/shared/components/ThemeToggle'
import { useCurrentUser } from '@/shared/hooks/useCurrentUser'
import { useLogout } from '@/shared/hooks/useLogout'
import { Button } from '@/shared/ui/button'

// Placeholder until the real dashboard is migrated from Blazor. The route guard guarantees `me`.
export default function HomePage() {
  const { data: user } = useCurrentUser()
  const { logout, isPending } = useLogout()

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col gap-6 p-4 md:p-6">
      <PageHeader
        title={user ? `Salut, ${user.username}` : 'Salut'}
        description="Aici va fi panoul tau: antrenamente, nutritie si parteneri."
        actions={<ThemeToggle />}
      />

      <section
        aria-labelledby="account-heading"
        className="rounded-xl border border-border bg-card p-5"
      >
        <h2 id="account-heading" className="text-xl font-semibold">
          Contul tau
        </h2>
        <dl className="mt-3 grid gap-3 text-base sm:grid-cols-[auto_1fr] sm:gap-x-6">
          <dt className="text-muted-foreground">Nume de utilizator</dt>
          <dd className="font-medium break-all">{user?.username}</dd>
          <dt className="text-muted-foreground">Email</dt>
          <dd className="font-medium break-all">{user?.email}</dd>
        </dl>
      </section>

      <div>
        <Button type="button" variant="outline" onClick={() => void logout()} aria-busy={isPending}>
          <LogOutIcon aria-hidden="true" />
          {isPending ? 'Se deconecteaza...' : 'Iesi din cont'}
        </Button>
      </div>
    </div>
  )
}
