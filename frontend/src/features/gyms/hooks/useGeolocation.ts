import { useCallback, useEffect, useRef, useState } from 'react'

import type { LatLng } from '../lib/gyms'

export type GeoErrorReason = 'denied' | 'unavailable' | 'timeout' | 'unsupported' | 'insecure'

export type GeoState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'success'; position: LatLng }
  | { status: 'error'; reason: GeoErrorReason }

const OPTIONS: PositionOptions = {
  // Network/Wi-Fi position is accurate enough for a 0.5 km radius and much faster than GPS.
  enableHighAccuracy: false,
  timeout: 15_000,
  // Reuse a position from the last minute instead of asking the hardware again.
  maximumAge: 60_000,
}

// GeolocationPositionError codes (named constants are not available in every environment).
const REASON_BY_CODE: Record<number, GeoErrorReason> = {
  1: 'denied',
  2: 'unavailable',
  3: 'timeout',
}

/**
 * The browser's position, asked for only when `locate()` is called (a button press), never on
 * page load: browsers show the permission prompt then, and users trust it more when they asked.
 */
export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: 'idle' })
  // Ignores the answer of an older request (or one that arrives after unmount).
  const requestId = useRef(0)

  useEffect(() => {
    return () => {
      requestId.current += 1
    }
  }, [])

  const locate = useCallback(() => {
    // On http://<LAN IP> the page is not a secure context and the browser refuses geolocation
    // without asking, which would otherwise look like "denied".
    if (!window.isSecureContext) {
      setState({ status: 'error', reason: 'insecure' })
      return
    }
    if (!('geolocation' in navigator)) {
      setState({ status: 'error', reason: 'unsupported' })
      return
    }

    const id = ++requestId.current
    setState({ status: 'locating' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (id !== requestId.current) return
        setState({ status: 'success', position: { lat: coords.latitude, lng: coords.longitude } })
      },
      (error) => {
        if (id !== requestId.current) return
        setState({ status: 'error', reason: REASON_BY_CODE[error.code] ?? 'unavailable' })
      },
      OPTIONS,
    )
  }, [])

  return { state, locate }
}
