import { isApiError } from '@/api/client'
import { useGetApiGymsNearby } from '@/api/generated/gyms/gyms'

import { type GymWithDistance, type LatLng, sortByDistance } from '../lib/gyms'

/**
 * GET /api/gyms/nearby for a position and radius, sorted nearest first. Every call goes
 * through the API to OpenStreetMap (Overpass), a free shared service that can take up to
 * about a minute when busy. The API caches answers for 24 h; here they are kept for
 * 10 minutes, so going back to a radius already searched shows its list at once.
 * No request timeout here on purpose: the API has its own 60 s budget and answers 503 after it.
 */
export function useNearbyGyms(position: LatLng | null, radius: number) {
  // ~11 m precision: a GPS jitter of a few metres reuses the cached answer.
  const round = (v: number) => Math.round(v * 1e4) / 1e4
  const lat = position ? round(position.lat) : 0
  const lng = position ? round(position.lng) : 0

  return useGetApiGymsNearby(
    { lat, lng, radius },
    {
      query: {
        enabled: position !== null,
        staleTime: 10 * 60_000,
        // Retry once only when the server could not be reached (status 0). Not after an HTTP
        // error: a 503 means the API already tried every OpenStreetMap server for up to a
        // minute, so retrying at once would just double the wait. "Reincearca" is the user's call.
        retry: (failureCount, error) => isApiError(error) && error.status === 0 && failureCount < 1,
        select: (response): GymWithDistance[] => {
          if (response.status !== 200) throw new Error(`Unexpected status ${response.status}`)
          return sortByDistance(response.data, { lat, lng })
        },
      },
    },
  )
}

/** A plain Romanian reason for a failed search. */
export function nearbyErrorMessage(error: unknown): string {
  if (isApiError(error) && error.status === 0) {
    return 'Nu ne putem conecta la server. Verifica internetul si reincearca.'
  }
  if (isApiError(error) && error.status >= 500) {
    return 'Serviciul de harti (OpenStreetMap) este aglomerat acum. Reincearca peste un minut.'
  }
  return 'Nu am putut cauta salile din jurul tau. Reincearca.'
}
