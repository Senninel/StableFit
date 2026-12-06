import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether a CSS media query matches, kept up to date when the window is resized or rotated.
 * False where `matchMedia` does not exist (tests in jsdom), so phones' layout is the default.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => undefined
      const list = window.matchMedia(query)
      list.addEventListener('change', onChange)
      return () => list.removeEventListener('change', onChange)
    },
    [query],
  )
  const getSnapshot = () =>
    typeof window.matchMedia === 'function' && window.matchMedia(query).matches
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}

/** Tailwind's `md` breakpoint: tablets and desktops get dialogs, phones get bottom sheets. */
export const DESKTOP_QUERY = '(min-width: 768px)'
