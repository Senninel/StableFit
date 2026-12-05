import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '@/shared/components/ThemeProvider'
import { jsonResponse } from '@/test/render'

import { AppLayout } from './AppLayout'

const user = { userId: '1', email: 'ana@exemplu.ro', username: 'ana.pop' }

function renderShell(path = '/') {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(200, user))
    if (url.endsWith('/api/auth/logout') && init?.method === 'POST') {
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    return Promise.reject(new Error(`unexpected ${url}`))
  })
  vi.stubGlobal('fetch', fetchMock)

  const router = createMemoryRouter(
    [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <p>Pagina acasa</p> },
          { path: '/altceva', element: <p>Alta pagina</p> },
        ],
      },
      { path: '/login', element: <p>Pagina login</p> },
    ],
    { initialEntries: [path] },
  )
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return { router, fetchMock }
}

describe('AppLayout', () => {
  it('renders the page inside the shell with logo, theme toggle and account menu', async () => {
    renderShell()
    expect(screen.getByText('Pagina acasa')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'StableFit, pagina principala' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /tema/ })).toBeInTheDocument()
    expect(
      await screen.findByRole('button', { name: 'Meniul contului, ana.pop' }),
    ).toBeInTheDocument()
  })

  it('logo goes home from another page', async () => {
    const { router } = renderShell('/altceva')
    await userEvent.click(screen.getByRole('link', { name: 'StableFit, pagina principala' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(screen.getByText('Pagina acasa')).toBeInTheDocument()
  })

  it('logs out from the account menu and lands on /login', async () => {
    const { router, fetchMock } = renderShell()

    await userEvent.click(await screen.findByRole('button', { name: 'Meniul contului, ana.pop' }))
    expect(await screen.findByText('ana@exemplu.ro')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('menuitem', { name: 'Iesi din cont' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.state).toEqual({ loggedOut: true })
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/auth\/logout$/),
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
  })
})
