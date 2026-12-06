import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { ThemeProvider } from '@/shared/components/ThemeProvider'

/**
 * Renders one page inside a memory router + fresh QueryClient. Other paths render a marker.
 * `initialEntry` starts at another URL of the same route, e.g. with a query string.
 */
export function renderRoute(path: string, element: ReactElement, initialEntry: string = path) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const router = createMemoryRouter(
    [
      { path, element },
      { path: '*', element: <p>Pagina: ruta alta</p> },
    ],
    { initialEntries: [initialEntry] },
  )
  return {
    router,
    ...render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>,
    ),
  }
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' },
  })
}
