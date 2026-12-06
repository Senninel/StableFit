import { CheckIcon, ClockIcon, ExternalLinkIcon, MapIcon, MapPinIcon, StarIcon } from 'lucide-react'
import { useId } from 'react'

import { cn } from '@/shared/lib/utils'
import { Button, buttonVariants } from '@/shared/ui/button'
import { Spinner } from '@/shared/ui/spinner'

import { formatDistance, type GymWithDistance, mapUrl, safeWebsite } from '../lib/gyms'

interface GymCardProps {
  gym: GymWithDistance
  isCurrent: boolean
  isSaving: boolean
  onSet: () => void
}

/** One search result: name, distance, address, hours, and the set / map / website actions. */
export function GymCard({ gym, isCurrent, isSaving, onSet }: Readonly<GymCardProps>) {
  const headingId = useId()
  const website = safeWebsite(gym.website)
  const linkClass = cn(buttonVariants({ variant: 'ghost' }), 'text-primary-tint')

  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        'flex flex-col gap-3 rounded-xl border bg-card p-4',
        isCurrent ? 'border-foreground/40' : 'border-border',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={headingId} className="text-lg font-semibold break-words">
            {gym.name}
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-base font-medium tabular-nums">
            <MapPinIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            {formatDistance(gym.distance)}
          </p>
        </div>
        {isCurrent ? (
          // Icon + text, never colour alone.
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-3 py-1 text-sm font-medium">
            <CheckIcon aria-hidden="true" className="size-4" />
            Sala ta
          </span>
        ) : null}
      </div>

      {gym.address || gym.openingHours ? (
        <dl className="flex flex-col gap-1 text-base text-muted-foreground">
          {gym.address ? (
            <div className="flex gap-1.5">
              <dt className="sr-only">Adresa</dt>
              <dd className="break-words">{gym.address}</dd>
            </div>
          ) : null}
          {gym.openingHours ? (
            <div className="flex items-start gap-1.5">
              <dt>
                <ClockIcon aria-hidden="true" className="mt-1 size-4 shrink-0" />
                <span className="sr-only">Program</span>
              </dt>
              <dd className="break-words">{gym.openingHours}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {isCurrent ? null : (
          <Button
            type="button"
            variant="outline"
            aria-busy={isSaving}
            aria-describedby={headingId}
            onClick={onSet}
          >
            {isSaving ? <Spinner aria-hidden="true" /> : <StarIcon aria-hidden="true" />}
            {isSaving ? 'Se salveaza...' : 'Seteaza ca sala mea'}
          </Button>
        )}
        <a
          href={mapUrl(gym)}
          target="_blank"
          rel="noopener noreferrer"
          aria-describedby={headingId}
          className={linkClass}
        >
          <MapIcon aria-hidden="true" />
          Harta
        </a>
        {website ? (
          <a
            href={website}
            target="_blank"
            rel="noopener noreferrer"
            aria-describedby={headingId}
            className={linkClass}
          >
            <ExternalLinkIcon aria-hidden="true" />
            Site
          </a>
        ) : null}
      </div>
    </article>
  )
}
