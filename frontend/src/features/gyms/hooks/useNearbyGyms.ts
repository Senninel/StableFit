import { isApiError } from '@/api/client'
import { useGetApiGymsNearby } from '@/api/generated/gyms/gyms'

import { type GymWithDistance, type LatLng, sortByDistance } from '../lib/gyms'

/**
 * GET /api/gyms/nearby for a position and radius, sorted nearest first. Every call goes
 * through the API to OpenStreetMap (Overpass), a free shared service, so results are cached
 * for 10 minutes: going back to a radius already searched shows its list at once.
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
        // One retry for network/5xx (Overpass is sometimes busy); a 4xx will not fix itself.
        retry: (failureCount, error) =>
          !(isApiError(error) && error.status >= 400 && error.status < 500) && failureCount < 1,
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
    return 'Serviciul de harti (OpenStreetMap) nu raspunde acum. Reincearca in cateva secunde.'
  }
  return 'Nu am putut cauta salile din jurul tau. Reincearca.'
}
