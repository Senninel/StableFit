import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '@/shared/components/ThemeProvider'
import { jsonResponse } from '@/test/render'

import OnboardingPage from './OnboardingPage'

const me = { userId: 'u1', email: 'ana@exemplu.ro', username: 'ana.pop' }
const notFound = () => jsonResponse(404, { title: 'NOT_FOUND', status: 404 })

interface Calls {
  post: unknown[]
  put: unknown[]
}

function setup({ failFirstPost = false, hasProfile = false } = {}) {
  const calls: Calls = { post: [], put: [] }
  let created = false
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const body = init?.body ? (JSON.parse(init.body as string) as unknown) : undefined
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(200, me))
      if (url.endsWith('/api/user-profiles') && method === 'POST') {
        calls.post.push(body)
        if (failFirstPost && calls.post.length === 1) {
          return Promise.resolve(jsonResponse(500, { title: 'boom' }))
        }
        created = true
        return Promise.resolve(jsonResponse(201, { id: 'p1' }))
      }
      if (url.endsWith('/api/user-profiles/me') && method === 'PUT') {
        calls.put.push(body)
        return Promise.resolve(new Response(null, { status: 204 }))
      }
      if (url.endsWith('/api/user-profiles/me')) {
        return Promise.resolve(
          hasProfile || created ? jsonResponse(200, { id: 'p1', goal: 0 }) : notFound(),
        )
      }
      return Promise.reject(new Error(`unexpected ${method} ${url}`))
    }),
  )

  const router = createMemoryRouter(
    [
      { path: '/onboarding', element: <OnboardingPage /> },
      { path: '/', element: <p>Pagina acasa</p> },
    ],
    { initialEntries: ['/onboarding'] },
  )
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  )
  return { router, calls }
}

async function fillAllSteps() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /Slabire/ }))
  await user.click(screen.getByRole('button', { name: 'Continua' }))
  await user.click(await screen.findByRole('button', { name: 'Femeie' }))
  await user.type(screen.getByLabelText('Varsta (ani)'), '31')
  await user.type(screen.getByLabelText('Inaltime (cm)'), '165')
  await user.type(screen.getByLabelText('Greutate (kg)'), '64,5')
  await user.click(screen.getByRole('button', { name: 'Continua' }))
  await user.click(await screen.findByRole('button', { name: 'Marti' }))
  await user.click(screen.getByRole('button', { name: 'Continua' }))
  await screen.findByText('Pas 4 din 4')
  return user
}

afterEach(() => vi.unstubAllGlobals())

describe('OnboardingPage', () => {
  it('validates each step before moving on and shows "Pas X din N"', async () => {
    setup()
    const user = userEvent.setup()
    expect(await screen.findByText('Pas 1 din 4')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continua' }))
    expect(await screen.findByText('Alege un obiectiv.')).toBeInTheDocument()
    expect(screen.getByText('Pas 1 din 4')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Mentinere/ }))
    await user.click(screen.getByRole('button', { name: 'Continua' }))
    expect(await screen.findByText('Pas 2 din 4')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Despre corpul tau' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Continua' }))
    // Listed in the summary and next to the field.
    expect(await screen.findAllByText('Alege una dintre optiuni.')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Barbat' })).toHaveFocus()
  })

  it('Back keeps the answers', async () => {
    setup()
    const user = await fillAllSteps()
    await user.click(screen.getByRole('button', { name: 'Inapoi' }))
    await user.click(screen.getByRole('button', { name: 'Inapoi' }))
    expect(screen.getByLabelText('Greutate (kg)')).toHaveValue('64,5')
    expect(screen.getByRole('button', { name: 'Femeie' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Inapoi' }))
    expect(screen.getByRole('button', { name: /Slabire/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('creates the whole profile in one POST (no PUT), then goes home', async () => {
    const { router, calls } = setup()
    const user = await fillAllSteps()
    expect(screen.getByLabelText('Numele afisat')).toHaveValue('ana.pop')
    await user.clear(screen.getByLabelText('Numele afisat'))
    await user.type(screen.getByLabelText('Numele afisat'), 'Ana Pop')
    await user.click(screen.getByRole('button', { name: 'Creeaza profilul' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(calls.post).toEqual([
      {
        username: 'ana.pop',
        email: 'ana@exemplu.ro',
        name: 'Ana Pop',
        goal: 0,
        biologicalSex: 1,
        ageYears: 31,
        heightCm: 165,
        weightKg: 64.5,
        dailyCalorieTarget: null,
        scheduleDays: [2],
        bio: '',
      },
    ])
    expect(calls.put).toEqual([])
  })

  it('after a failed POST, the answers stay and the retry sends the same POST', async () => {
    const { router, calls } = setup({ failFirstPost: true })
    const user = await fillAllSteps()
    await user.click(screen.getByRole('button', { name: 'Creeaza profilul' }))
    expect(
      await screen.findByText('Nu am putut salva profilul. Incearca din nou.'),
    ).toBeInTheDocument()
    expect(screen.getByText('Pas 4 din 4')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Creeaza profilul' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(calls.post).toHaveLength(2)
    expect(calls.post[1]).toEqual(calls.post[0])
    expect(calls.put).toEqual([])
  })

  it('sends users who already have a profile home', async () => {
    const { router } = setup({ hasProfile: true })
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })
})
