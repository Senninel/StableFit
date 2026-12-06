import { CrosshairIcon, DumbbellIcon, LocateFixedIcon, MapPinIcon, SearchXIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { EmptyState } from '@/shared/components/EmptyState'
import { ErrorState } from '@/shared/components/ErrorState'
import { PageHeader } from '@/shared/components/PageHeader'
import { Stepper } from '@/shared/components/Stepper'
import { useMyProfile } from '@/shared/hooks/useMyProfile'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { Spinner } from '@/shared/ui/spinner'

import { GymCard } from '../components/GymCard'
import { LocationError } from '../components/LocationError'
import { useGeolocation } from '../hooks/useGeolocation'
import { nearbyErrorMessage, useNearbyGyms } from '../hooks/useNearbyGyms'
import { savedGymOf, useSetPreferredGym } from '../hooks/useSetPreferredGym'
import {
  distanceMeters,
  formatDistance,
  formatGymCount,
  formatRadius,
  gymKey,
  isCurrentGym,
  type LatLng,
  RADIUS_DEFAULT,
  RADIUS_MAX,
  RADIUS_MIN,
  RADIUS_STEP,
} from '../lib/gyms'

/**
 * The radius shown on the stepper and the radius actually searched. Stepper taps reach the
 * search only after 400 ms without a tap (3 quick taps = 1 request to OpenStreetMap);
 * `searchNow` skips the wait for explicit actions (the location button, "Cauta in 3 km").
 */
function useSearchRadius() {
  const [radius, setRadius] = useState(RADIUS_DEFAULT)
  const [searchRadius, setSearchRadius] = useState(RADIUS_DEFAULT)
  useEffect(() => {
    if (radius === searchRadius) return
    const id = setTimeout(() => setSearchRadius(radius), 400)
    return () => clearTimeout(id)
  }, [radius, searchRadius])
  const searchNow = (value: number) => {
    setRadius(value)
    setSearchRadius(value)
  }
  return { radius, setRadius, searchRadius, searchNow }
}

export default function GymsPage() {
  const { data: profile } = useMyProfile()
  const { state: geo, locate } = useGeolocation()
  const { radius, setRadius, searchRadius, searchNow } = useSearchRadius()
  const position = geo.status === 'success' ? geo.position : null

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="Sala mea"
        description="Alege sala la care te antrenezi. Iti gasim parteneri mai aproape de ea."
      />

      <CurrentGym profile={profile} position={position} />

      <section
        aria-labelledby="search-heading"
        className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:p-5"
      >
        <h2 id="search-heading" className="text-xl font-semibold">
          Sali in apropiere
        </h2>

        <div className="flex flex-col gap-2">
          <p aria-hidden="true" className="text-base font-medium">
            Raza de cautare
          </p>
          <Stepper
            value={radius}
            onChange={setRadius}
            min={RADIUS_MIN}
            max={RADIUS_MAX}
            step={RADIUS_STEP}
            format={formatRadius}
            label="Raza de cautare"
            decreaseLabel="Scade raza"
            increaseLabel="Mareste raza"
          />
        </div>

        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant={position ? 'outline' : 'default'}
            size="lg"
            className="w-full sm:w-auto sm:self-start"
            aria-busy={geo.status === 'locating'}
            onClick={() => {
              if (geo.status === 'locating') return
              searchNow(radius)
              locate()
            }}
          >
            {geo.status === 'locating' ? (
              <Spinner aria-hidden="true" />
            ) : (
              <LocateFixedIcon aria-hidden="true" />
            )}
            {locateLabel(geo.status === 'locating', position !== null)}
          </Button>
          {geo.status === 'idle' || geo.status === 'locating' ? (
            <p className="text-sm text-muted-foreground">
              Locatia ta se foloseste doar pentru cautare si nu se salveaza.
            </p>
          ) : null}
        </div>

        {geo.status === 'error' ? <LocationError reason={geo.reason} onRetry={locate} /> : null}
      </section>

      {position ? (
        <Results position={position} radius={searchRadius} profile={profile} onRadius={searchNow} />
      ) : null}
    </div>
  )
}

function locateLabel(locating: boolean, hasPosition: boolean): string {
  if (locating) return 'Se cauta locatia...'
  return hasPosition ? 'Actualizeaza locatia' : 'Foloseste locatia mea'
}

function CurrentGym({
  profile,
  position,
}: Readonly<{
  profile: ReturnType<typeof useMyProfile>['data']
  position: LatLng | null
}>) {
  return (
    <section
      aria-labelledby="current-gym-heading"
      className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 md:p-5"
    >
      <h2 id="current-gym-heading" className="text-sm font-medium text-muted-foreground">
        Sala ta acum
      </h2>
      {profile ? (
        <CurrentGymDetails profile={profile} position={position} />
      ) : (
        <Skeleton className="h-7 w-2/3" aria-busy="true" aria-label="Se incarca sala ta" />
      )}
    </section>
  )
}

function CurrentGymDetails({
  profile,
  position,
}: Readonly<{
  profile: NonNullable<ReturnType<typeof useMyProfile>['data']>
  position: LatLng | null
}>) {
  const saved = savedGymOf(profile)
  const name = profile.preferredGymName

  if (!name) {
    return (
      <div className="flex items-start gap-3">
        <DumbbellIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <p className="text-base text-muted-foreground">
          Nu ai ales inca o sala. Cauta mai jos salile din jurul tau.
        </p>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3">
      <MapPinIcon aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary-tint" />
      <div className="min-w-0">
        <p className="text-xl font-semibold break-words">{name}</p>
        {profile.preferredGymAddress ? (
          <p className="text-base text-muted-foreground break-words">
            {profile.preferredGymAddress}
          </p>
        ) : null}
        {saved && position ? (
          <p className="text-base text-muted-foreground tabular-nums">
            Distanta:{' '}
            {formatDistance(
              distanceMeters(position, { lat: saved.latitude, lng: saved.longitude }),
            )}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function Results({
  position,
  radius,
  profile,
  onRadius,
}: Readonly<{
  position: LatLng
  radius: number
  profile: ReturnType<typeof useMyProfile>['data']
  onRadius: (radius: number) => void
}>) {
  const nearby = useNearbyGyms(position, radius)
  const { setGym, pendingGym } = useSetPreferredGym()

  if (nearby.isPending) {
    return (
      <div aria-busy="true" aria-label="Se cauta salile" className="flex flex-col gap-3">
        {/* A calm note, not an alert: a busy OpenStreetMap server can take up to a minute. */}
        {/* <output> is a polite live region (implicit role "status"). */}
        <output className="flex items-start gap-2 text-base text-muted-foreground">
          <Spinner aria-hidden="true" className="mt-1 shrink-0" />
          Cautam salile din jur. Cand serviciul de harti este aglomerat, poate dura pana la un
          minut.
        </output>
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-11 w-48" />
          </div>
        ))}
      </div>
    )
  }

  if (nearby.isError) {
    return (
      <ErrorState
        title="Nu am putut cauta salile"
        message={nearbyErrorMessage(nearby.error)}
        onRetry={() => void nearby.refetch()}
      />
    )
  }

  const gyms = nearby.data
  if (gyms.length === 0) {
    const next = Math.min(RADIUS_MAX, radius + 1000)
    return (
      <EmptyState
        icon={radius < RADIUS_MAX ? SearchXIcon : CrosshairIcon}
        title={`Nicio sala in ${formatRadius(radius)}`}
        description={
          radius < RADIUS_MAX
            ? 'OpenStreetMap nu are nicio sala pe aceasta raza. Cauta mai departe.'
            : 'Aceasta este raza maxima. Incearca dintr-un alt loc.'
        }
        action={
          radius < RADIUS_MAX ? (
            <Button type="button" onClick={() => onRadius(next)}>
              Cauta in {formatRadius(next)}
            </Button>
          ) : null
        }
      />
    )
  }

  const previous = savedGymOf(profile)
  return (
    <section aria-labelledby="results-heading" className="flex flex-col gap-3">
      <h2
        id="results-heading"
        className="text-base font-medium text-muted-foreground"
        aria-live="polite"
      >
        {formatGymCount(gyms.length)} in {formatRadius(radius)}
      </h2>
      <ul className="flex flex-col gap-3">
        {gyms.map((gym) => (
          <li key={gymKey(gym)}>
            <GymCard
              gym={gym}
              isCurrent={isCurrentGym(gym, profile)}
              isSaving={pendingGym !== null && gymKey(pendingGym) === gymKey(gym)}
              onSet={() => void setGym(gym, previous)}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
