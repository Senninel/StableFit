import { PageHeader } from '@/shared/components/PageHeader'
import { useCurrentUser } from '@/shared/hooks/useCurrentUser'

// Placeholder until the real dashboard is migrated from Blazor. The route guard guarantees `me`;
// header, theme toggle and logout live in AppLayout.
export default function HomePage() {
  const { data: user } = useCurrentUser()

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title={user ? `Salut, ${user.username}` : 'Salut'}
        description="Aici va fi panoul tau: antrenamente, nutritie si parteneri."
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
    </div>
  )
}
