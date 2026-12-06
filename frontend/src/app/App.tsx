import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { RouterProvider } from 'react-router'

import { setUnauthorizedHandler } from '@/api/client'
import { ThemeProvider } from '@/shared/components/ThemeProvider'
import { Toaster } from '@/shared/ui/sonner'

import { createQueryClient } from './query-client'
import { router } from './router'
import { createUnauthorizedHandler } from './unauthorized'

export function App() {
  const [queryClient] = useState(() => {
    const client = createQueryClient()
    setUnauthorizedHandler(createUnauthorizedHandler(router))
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
