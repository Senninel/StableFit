import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '@/shared/components/ThemeProvider'
import { jsonResponse } from '@/test/render'

import { createQueryClient } from './query-client'
import { RequireProfile } from './guards'

function renderGuard(profileResponse: () => Response, client?: QueryClient) {
  const fetchMock = vi.fn((url: string) =>
    url.endsWith('/api/user-profiles/me')
      ? Promise.resolve(profileResponse())
      : Promise.reject(new Error(`unexpected ${url}`)),
  )
  vi.stubGlobal('fetch', fetchMock)
  const router = createMemoryRouter(
    [
      { element: <RequireProfile />, children: [{ path: '/nutrition', element: <p>Nutritie</p> }] },
      { path: '/onboarding', element: <p>Onboarding</p> },
    ],
    { initialEntries: ['/nutrition'] },
  )
  render(
    <ThemeProvider>
      <QueryClientProvider client={client ?? createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return { router, fetchMock }
}

afterEach(() => vi.unstubAllGlobals())

describe('RequireProfile', () => {
  it('renders the page when the user has a profile', async () => {
    renderGuard(() => jsonResponse(200, { id: 'p1' }))
    expect(await screen.findByText('Nutritie')).toBeInTheDocument()
  })

  it('sends a user without a profile (404) to /onboarding at once, without retrying', async () => {
    const { router, fetchMock } = renderGuard(() => jsonResponse(404, { status: 404 }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/onboarding'))
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('shows an error state (not onboarding) when the profile cannot load', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { router } = renderGuard(() => jsonResponse(500, { title: 'boom' }), client)
    expect(await screen.findByText(/Nu am putut incarca profilul/)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/nutrition')
  })
})
