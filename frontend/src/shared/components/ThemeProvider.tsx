import { type ReactNode, useCallback, useLayoutEffect, useMemo, useState } from 'react'

import {
  THEME_STORAGE_KEY,
  type Theme,
  ThemeContext,
  readStoredTheme,
} from '@/shared/lib/theme-context'

export function ThemeProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [theme, setTheme] = useState<Theme>(readStoredTheme)

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const changeTheme = useCallback((next: Theme) => {
    setTheme(next)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Storage unavailable (private mode): the choice lasts for this visit only.
    }
  }, [])

  const value = useMemo(
    () => ({
      theme,
      setTheme: changeTheme,
      toggleTheme: () => changeTheme(theme === 'dark' ? 'light' : 'dark'),
    }),
    [theme, changeTheme],
  )

  return <ThemeContext value={value}>{children}</ThemeContext>
}
