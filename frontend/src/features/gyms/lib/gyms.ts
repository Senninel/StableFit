import type { GymDto, UserProfileDto } from '@/api/generated/model'

export interface LatLng {
  lat: number
  lng: number
}

/** Search radius in metres: 0.5 to 5 km in 0.5 km steps, as on the Blazor page. */
export const RADIUS_MIN = 500
export const RADIUS_MAX = 5000
export const RADIUS_STEP = 500
export const RADIUS_DEFAULT = 2000

const EARTH_RADIUS_M = 6_371_000

/**
 * Great-circle distance in metres (haversine formula). The API returns only each gym's
 * coordinates, so the page measures from the user's position itself.
 */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)))
}

export interface GymWithDistance extends GymDto {
  distance: number
}

/** Adds the distance from `origin` to every gym and sorts nearest first. */
export function sortByDistance(gyms: readonly GymDto[], origin: LatLng): GymWithDistance[] {
  return gyms
    .map((gym) => ({
      ...gym,
      distance: distanceMeters(origin, { lat: gym.latitude, lng: gym.longitude }),
    }))
    .sort((a, b) => a.distance - b.distance)
}

const metres = new Intl.NumberFormat('ro-RO', { style: 'unit', unit: 'meter' })
const kilometres = new Intl.NumberFormat('ro-RO', {
  style: 'unit',
  unit: 'kilometer',
  maximumFractionDigits: 1,
})

/** "850 m" below 1 km (rounded to 10 m), "1,2 km" from 1 km up. */
export function formatDistance(meters: number): string {
  const rounded = Math.round(meters / 10) * 10
  if (rounded < 1000) return metres.format(rounded)
  return kilometres.format(meters / 1000)
}

/** A radius in metres shown in km: "0,5 km", "2 km". */
export function formatRadius(meters: number): string {
  return kilometres.format(meters / 1000)
}

const plural = new Intl.PluralRules('ro-RO')

/** "1 sala gasita", "3 sali gasite", "20 de sali gasite" (Romanian adds "de" from 20). */
export function formatGymCount(count: number): string {
  const n = new Intl.NumberFormat('ro-RO').format(count)
  switch (plural.select(count)) {
    case 'one':
      return `${n} sala gasita`
    case 'few':
      return `${n} sali gasite`
    default:
      return `${n} de sali gasite`
  }
}

/**
 * OpenStreetMap data is written by anyone, so a website tag can be "sala.ro" or even a
 * "javascript:" link. Returns a safe absolute http(s) URL, or null.
 */
export function safeWebsite(raw: string | null | undefined): string | null {
  const value = raw?.trim()
  if (!value) return null
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

/** Stable identity of a search result (OSM has no id in the DTO; name + position is unique enough). */
export function gymKey(gym: Pick<GymDto, 'name' | 'latitude' | 'longitude'>): string {
  return `${gym.name}|${gym.latitude}|${gym.longitude}`
}

export function mapUrl(gym: Pick<GymDto, 'latitude' | 'longitude'>): string {
  const { latitude: lat, longitude: lng } = gym
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`
}

/** Two OSM entries within this distance with the same name are the same gym. */
const SAME_GYM_METERS = 100

/**
 * Is this search result the user's saved gym? The profile stores only name, address and
 * coordinates, so match the name (ignoring case and spaces) and, when saved, the position:
 * chains have several gyms with the same name.
 */
export function isCurrentGym(gym: GymDto, profile: UserProfileDto | undefined): boolean {
  const saved = profile?.preferredGymName
  if (!saved) return false
  if (saved.trim().toLowerCase() !== gym.name.trim().toLowerCase()) return false
  const lat = profile.preferredGymLatitude
  const lng = profile.preferredGymLongitude
  if (lat == null || lng == null) return true
  return distanceMeters({ lat, lng }, { lat: gym.latitude, lng: gym.longitude }) <= SAME_GYM_METERS
}
