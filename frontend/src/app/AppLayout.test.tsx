import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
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
          { path: '/nutrition', element: <p>Pagina nutritie</p> },
          { path: '/profile', element: <p>Pagina profil</p> },
          { path: '/sala-mea', element: <p>Pagina sala</p> },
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

  it('renders the tab bar (4 tabs) and the sidebar (6 links), marking the active page', () => {
    renderShell('/nutrition')
    const [sidebar, tabBar] = screen.getAllByRole('navigation', { name: 'Navigare principala' })
    if (!sidebar || !tabBar) throw new Error('both navs expected')

    expect(
      within(tabBar)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Acasa', 'Antrenament', 'Nutritie', 'Parteneri'])
    expect(
      within(sidebar)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual(['Acasa', 'Antrenament', 'Nutritie', 'Parteneri', 'Profil', 'Sala mea'])
    expect(within(tabBar).getByRole('link', { name: 'Nutritie' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    // "/" is matched exactly, so Acasa is not active on other pages.
    expect(within(tabBar).getByRole('link', { name: 'Acasa' })).not.toHaveAttribute('aria-current')
  })

  it('navigates with a tab', async () => {
    const { router } = renderShell('/nutrition')
    const tabBar = screen.getAllByRole('navigation', { name: 'Navigare principala' })[1]
    if (!tabBar) throw new Error('tab bar expected')
    await userEvent.click(within(tabBar).getByRole('link', { name: 'Acasa' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('account menu links to Profil and Sala mea above logout', async () => {
    const { router } = renderShell()
    await userEvent.click(await screen.findByRole('button', { name: 'Meniul contului, ana.pop' }))
    const items = (await screen.findAllByRole('menuitem')).map((i) => i.textContent)
    expect(items).toEqual(['Profil', 'Sala mea', 'Iesi din cont'])

    await userEvent.click(screen.getByRole('menuitem', { name: 'Sala mea' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/sala-mea'))
  })
})
