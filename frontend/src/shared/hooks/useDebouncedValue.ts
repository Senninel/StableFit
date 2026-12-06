import { useEffect, useState } from 'react'

/**
 * `value`, but only after it has stopped changing for `delayMs`. Typing "chicken" quickly
 * then sends one request instead of seven.
 */
export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(id)
  }, [value, delayMs])
  return debounced
}
