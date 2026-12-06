import { MapPinIcon, XIcon } from 'lucide-react'
import { Link } from 'react-router'

import type { UserProfileDto } from '@/api/generated/model'
import { Button, buttonVariants } from '@/shared/ui/button'
import { Spinner } from '@/shared/ui/spinner'

import { useClearPreferredGym } from '../hooks/useProfileMutations'

/** Preferred gym from the profile: shown with a Sterge action, or a link to pick one. */
export function PreferredGymCard({ profile }: Readonly<{ profile: UserProfileDto }>) {
  const { clear, isPending } = useClearPreferredGym()
  const name = profile.preferredGymName

  return (
    <section
      aria-labelledby="gym-heading"
      className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <h2 id="gym-heading" className="text-xl font-semibold">
        Sala mea
      </h2>
      {name ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <MapPinIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary-tint" />
            <div className="min-w-0">
              <p className="text-base font-medium break-words">{name}</p>
              {profile.preferredGymAddress ? (
                <p className="text-sm text-muted-foreground break-words">
                  {profile.preferredGymAddress}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Link to="/gyms" className={buttonVariants({ variant: 'outline' })}>
              Schimba sala
            </Link>
            <Button
              type="button"
              variant="destructive"
              aria-busy={isPending}
              onClick={() => void clear(profile)}
            >
              {isPending ? <Spinner aria-hidden="true" /> : <XIcon aria-hidden="true" />}
              {isPending ? 'Se sterge...' : 'Sterge'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-base text-muted-foreground">
            Nu ai ales o sala. Cu o sala aleasa iti gasim parteneri mai aproape.
          </p>
          <Link to="/gyms" className={buttonVariants({ variant: 'outline' })}>
            <MapPinIcon aria-hidden="true" />
            Alege o sala
          </Link>
        </div>
      )}
    </section>
  )
}
