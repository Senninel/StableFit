import { describe, expect, it } from 'vitest'

import type { GymDto, UserProfileDto } from '@/api/generated/model'

import {
  distanceMeters,
  formatDistance,
  formatGymCount,
  formatRadius,
  isCurrentGym,
  mapUrl,
  safeWebsite,
  sortByDistance,
} from './gyms'

// Non-breaking spaces from Intl become plain spaces, so expectations stay readable.
const plain = (s: string) => s.replace(/\s/g, ' ')

const gym = (name: string, latitude: number, longitude: number): GymDto => ({
  name,
  address: '',
  latitude,
  longitude,
})

describe('distanceMeters', () => {
  it('is zero for the same point', () => {
    expect(distanceMeters({ lat: 45.65, lng: 25.6 }, { lat: 45.65, lng: 25.6 })).toBe(0)
  })

  it('measures 0.01 degrees of latitude as about 1.1 km', () => {
    const d = distanceMeters({ lat: 45.65, lng: 25.6 }, { lat: 45.66, lng: 25.6 })
    expect(d).toBeGreaterThan(1105)
    expect(d).toBeLessThan(1120)
  })

  it('matches a known distance: Bucuresti to Brasov is about 140 km', () => {
    const d = distanceMeters({ lat: 44.4268, lng: 26.1025 }, { lat: 45.6427, lng: 25.5887 })
    expect(d / 1000).toBeCloseTo(141, 0)
  })
})

describe('sortByDistance', () => {
  it('adds the distance and puts the nearest gym first', () => {
    const origin = { lat: 45.65, lng: 25.6 }
    const sorted = sortByDistance(
      [gym('Departe', 45.68, 25.6), gym('Aproape', 45.651, 25.6), gym('Mijloc', 45.66, 25.6)],
      origin,
    )
    expect(sorted.map((g) => g.name)).toEqual(['Aproape', 'Mijloc', 'Departe'])
    expect(sorted[0]?.distance).toBeCloseTo(111, 0)
  })
})

describe('formatting (ro-RO)', () => {
  it('shows metres below 1 km, rounded to 10 m', () => {
    expect(plain(formatDistance(0))).toBe('0 m')
    expect(plain(formatDistance(847))).toBe('850 m')
    expect(plain(formatDistance(994))).toBe('990 m')
  })

  it('shows km with a decimal comma from 1 km', () => {
    expect(plain(formatDistance(996))).toBe('1 km')
    expect(plain(formatDistance(1234))).toBe('1,2 km')
    expect(plain(formatDistance(4980))).toBe('5 km')
  })

  it('shows the radius in km', () => {
    expect(plain(formatRadius(500))).toBe('0,5 km')
    expect(plain(formatRadius(2000))).toBe('2 km')
    expect(plain(formatRadius(3500))).toBe('3,5 km')
  })

  it('uses Romanian plural forms for the count', () => {
    expect(formatGymCount(1)).toBe('1 sala gasita')
    expect(formatGymCount(3)).toBe('3 sali gasite')
    expect(formatGymCount(19)).toBe('19 sali gasite')
    expect(formatGymCount(20)).toBe('20 de sali gasite')
    expect(formatGymCount(101)).toBe('101 sali gasite')
  })
})

describe('safeWebsite', () => {
  it('keeps http(s) links and adds https:// when the scheme is missing', () => {
    expect(safeWebsite('https://sala.ro/program')).toBe('https://sala.ro/program')
    expect(safeWebsite('http://sala.ro')).toBe('http://sala.ro/')
    expect(safeWebsite(' www.sala.ro ')).toBe('https://www.sala.ro/')
  })

  it('drops empty values and other schemes', () => {
    expect(safeWebsite(null)).toBeNull()
    expect(safeWebsite('  ')).toBeNull()
    expect(safeWebsite('javascript:alert(1)')).toBeNull()
    expect(safeWebsite('mailto:sala@exemplu.ro')).toBeNull()
  })
})

describe('mapUrl', () => {
  it('opens OpenStreetMap with a marker on the gym', () => {
    expect(mapUrl({ latitude: 45.65, longitude: 25.6 })).toBe(
      'https://www.openstreetmap.org/?mlat=45.65&mlon=25.6#map=17/45.65/25.6',
    )
  })
})

describe('isCurrentGym', () => {
  const profile = (name: string | null, lat: number | null, lng: number | null) =>
    ({
      preferredGymName: name,
      preferredGymLatitude: lat,
      preferredGymLongitude: lng,
    }) as UserProfileDto

  it('is false without a saved gym or profile', () => {
    expect(isCurrentGym(gym('Sala', 45.65, 25.6), undefined)).toBe(false)
    expect(isCurrentGym(gym('Sala', 45.65, 25.6), profile(null, null, null))).toBe(false)
  })

  it('matches name (ignoring case) and nearby position', () => {
    expect(
      isCurrentGym(gym('Sala Atletic ', 45.6501, 25.6), profile('sala atletic', 45.65, 25.6)),
    ).toBe(true)
  })

  it('does not mark another branch of a chain with the same name', () => {
    expect(
      isCurrentGym(gym('Sala Atletic', 45.66, 25.6), profile('Sala Atletic', 45.65, 25.6)),
    ).toBe(false)
  })

  it('falls back to the name when no position was saved', () => {
    expect(
      isCurrentGym(gym('Sala Atletic', 45.66, 25.6), profile('Sala Atletic', null, null)),
    ).toBe(true)
  })
})
