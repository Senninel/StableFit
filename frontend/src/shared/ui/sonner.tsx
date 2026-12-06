import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

import { useTheme } from '@/shared/lib/theme-context'

// shadcn's Sonner wrapper, adapted to read the theme from our own ThemeProvider (no next-themes).
function Toaster(props: Readonly<ToasterProps>) {
  const { theme } = useTheme()

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--border-radius': 'var(--radius)',
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          // Sonner sets 13px on the toast; the type scale stops at text-sm (14px).
          toast: 'cn-toast text-sm!',
          // Sonner draws a 24px action button ("Anuleaza"); touch targets need 44px.
          actionButton: 'h-11! rounded-lg! px-3! text-sm! font-medium!',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
