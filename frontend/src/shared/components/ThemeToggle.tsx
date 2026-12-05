import { MoonIcon, SunIcon } from 'lucide-react'

import { useTheme } from '@/shared/lib/theme-context'
import { Button } from '@/shared/ui/button'

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()
  const isDark = theme === 'dark'

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={isDark ? 'Comuta pe tema luminoasa' : 'Comuta pe tema intunecata'}
    >
      {isDark ? <SunIcon className="size-5" /> : <MoonIcon className="size-5" />}
    </Button>
  )
}
