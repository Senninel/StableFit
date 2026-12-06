import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiFetch, setUnauthorizedHandler } from '@/api/client'
import { ThemeProvider } from '@/shared/components/ThemeProvider'
import { jsonResponse } from '@/test/render'

import { createQueryClient } from './query-client'
import { GuestOnly, RequireAuth, RequireProfile } from './guards'
import { createUnauthorizedHandler } from './unauthorized'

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

/** A page whose two queries both get 401 at the same time. */
function TwoQueriesPage() {
  useQuery({ queryKey: ['a'], queryFn: () => apiFetch('/api/diary/a') })
  useQuery({ queryKey: ['b'], queryFn: () => apiFetch('/api/diary/b') })
  return <p>Jurnal</p>
}

describe('session expired (401 from a protected query)', () => {
  function renderApp(
    responses: { me: () => Response; profile: () => Response },
    start = '/nutrition?zi=azi',
  ) {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        if (url.endsWith('/api/auth/me')) return Promise.resolve(responses.me())
        if (url.endsWith('/api/user-profiles/me')) return Promise.resolve(responses.profile())
        if (url.includes('/api/diary/')) return Promise.resolve(new Response(null, { status: 401 }))
        return Promise.reject(new Error(`unexpected ${url}`))
      }),
    )
    const router = createMemoryRouter(
      [
        { element: <GuestOnly />, children: [{ path: '/login', element: <p>Pagina login</p> }] },
        {
          element: <RequireAuth />,
          children: [
            {
              element: <RequireProfile />,
              children: [
                { path: '/nutrition', element: <p>Nutritie</p> },
                { path: '/diary', element: <TwoQueriesPage /> },
              ],
            },
          ],
        },
      ],
      { initialEntries: [start] },
    )
    const redirects: string[] = []
    router.subscribe((state) => {
      if (state.navigation.state === 'idle' && state.location.pathname === '/login') {
        redirects.push(state.location.pathname + state.location.search)
      }
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    setUnauthorizedHandler(createUnauthorizedHandler(router))
    render(
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </ThemeProvider>,
    )
    return { router, redirects, queryClient }
  }

  it('redirects once, keeps the page in ?redirect and clears the cache after /login mounts', async () => {
    const { router, redirects, queryClient } = renderApp({
      me: () => jsonResponse(200, { userId: 'u1', email: 'ana@exemplu.ro', username: 'ana' }),
      profile: () => new Response(null, { status: 401 }),
    })

    expect(await screen.findByText('Pagina login')).toBeInTheDocument()
    await waitFor(() => expect(queryClient.getQueryCache().getAll()).toHaveLength(0))
    expect(redirects).toEqual(['/login?redirect=%2Fnutrition%3Fzi%3Dazi'])
    expect(router.state.location.state).toEqual({ loggedOut: true })
    expect(screen.queryByText(/Nu am putut incarca profilul/)).not.toBeInTheDocument()
  })

  it('an anonymous visit (401 from /me) also redirects only once', async () => {
    const { redirects } = renderApp({
      me: () => new Response(null, { status: 401 }),
      profile: () => new Response(null, { status: 401 }),
    })
    expect(await screen.findByText('Pagina login')).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 50))
    expect(redirects).toEqual(['/login?redirect=%2Fnutrition%3Fzi%3Dazi'])
  })

  it('two queries failing with 401 at once still redirect only once', async () => {
    const navigate = vi.fn()
    const { redirects, router } = renderApp(
      {
        me: () => jsonResponse(200, { userId: 'u1', email: 'ana@exemplu.ro', username: 'ana' }),
        profile: () => jsonResponse(200, { id: 'p1' }),
      },
      '/diary',
    )
    const original = router.navigate.bind(router)
    router.navigate = ((...args: Parameters<typeof original>) => {
      navigate(args[0])
      return original(...args)
    }) as typeof router.navigate
    expect(await screen.findByText('Pagina login')).toBeInTheDocument()
    await new Promise((r) => setTimeout(r, 50))
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(redirects).toEqual(['/login?redirect=%2Fdiary'])
  })
})
