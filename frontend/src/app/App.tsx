import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { RouterProvider } from 'react-router'

import { setUnauthorizedHandler } from '@/api/client'
import { ThemeProvider } from '@/shared/components/ThemeProvider'
import { Toaster } from '@/shared/ui/sonner'

import { createQueryClient } from './query-client'
import { router } from './router'

export function App() {
  const [queryClient] = useState(() => {
    const client = createQueryClient()
    // Session expired: forget everything cached for this user and go to /login.
    setUnauthorizedHandler(() => {
      client.clear()
      const { pathname, search } = router.state.location
      void router.navigate(`/login?redirect=${encodeURIComponent(pathname + search)}`, {
        replace: true,
      })
    })
    return client
  })

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster position="top-center" />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
