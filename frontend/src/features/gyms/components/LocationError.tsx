import { MapPinOffIcon, RotateCwIcon } from 'lucide-react'

import { Button } from '@/shared/ui/button'

import type { GeoErrorReason } from '../hooks/useGeolocation'

const MESSAGES: Record<GeoErrorReason, { title: string; text: string; retry: boolean }> = {
  denied: {
    title: 'Accesul la locatie este blocat',
    // After a refusal the browser does not ask again by itself: the user must allow it.
    text: 'Permite locatia pentru acest site din setarile browserului (iconita de langa adresa), apoi apasa Reincearca.',
    retry: true,
  },
  unavailable: {
    title: 'Nu am putut afla locatia',
    text: 'Verifica daca locatia (GPS) este pornita pe dispozitiv, apoi reincearca.',
    retry: true,
  },
  timeout: {
    title: 'Locatia a durat prea mult',
    text: 'Semnalul poate fi slab aici. Reincearca, eventual langa o fereastra.',
    retry: true,
  },
  insecure: {
    title: 'Locatia merge doar pe https',
    text: 'Browserul permite locatia doar pe o conexiune securizata. Deschide aplicatia la o adresa care incepe cu https://.',
    retry: false,
  },
  unsupported: {
    title: 'Browserul nu poate afla locatia',
    text: 'Incearca dintr-un browser mai nou, de exemplu Chrome, Safari sau Firefox.',
    retry: false,
  },
}

/** Why the position is missing, in plain words, with a retry where it can help. */
export function LocationError({
  reason,
  onRetry,
}: Readonly<{
  reason: GeoErrorReason
  onRetry: () => void
}>) {
  const { title, text, retry } = MESSAGES[reason]
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-destructive/50 p-3 sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 gap-2">
        <MapPinOffIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-destructive" />
        <div className="min-w-0">
          <p className="text-base font-semibold text-destructive">{title}</p>
          <p className="text-base text-muted-foreground">{text}</p>
        </div>
      </div>
      {retry ? (
        <Button type="button" variant="outline" onClick={onRetry} className="shrink-0">
          <RotateCwIcon aria-hidden="true" />
          Reincearca
        </Button>
      ) : null}
    </div>
  )
}
