import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { GymDto, UserProfileDto } from '@/api/generated/model'
import { Toaster } from '@/shared/ui/sonner'
import { jsonResponse, renderRoute } from '@/test/render'

import { nearbyErrorMessage } from '../hooks/useNearbyGyms'
import { ApiError } from '@/api/client'
import GymsPage from './GymsPage'

const HERE = { latitude: 45.65, longitude: 25.6 }

const profile: UserProfileDto = {
  id: 'p1',
  userId: 'u1',
  username: 'ana.pop',
  name: 'Ana Pop',
  email: 'ana@exemplu.ro',
  goal: 1,
  scheduleDays: [1],
  preferredGymName: 'Sala Veche',
  preferredGymAddress: 'Strada Veche 1',
  preferredGymLatitude: 45.7,
  preferredGymLongitude: 25.6,
}

// Returned far-first, to check the page sorts by distance.
const gyms: GymDto[] = [
  { name: 'Sala Departe', address: 'Strada Lunga 9', latitude: 45.67, longitude: 25.6 },
  {
    name: 'Sala Aproape',
    address: '',
    latitude: 45.654,
    longitude: 25.6,
    openingHours: 'Mo-Fr 06:00-22:00',
    website: 'javascript:alert(1)',
  },
  { name: 'Sala Veche', address: 'Strada Veche 1', latitude: 45.7, longitude: 25.6 },
]

type Geo = Parameters<Geolocation['getCurrentPosition']>
let getCurrentPosition: ReturnType<typeof vi.fn<(...args: Geo) => void>>

/** Answers each request with a position, or fails it with a GeolocationPositionError code. */
function mockGeolocation(...answers: Array<'ok' | 1 | 2 | 3>) {
  let call = 0
  getCurrentPosition = vi.fn<(...args: Geo) => void>((success, error) => {
    const answer = answers[Math.min(call++, answers.length - 1)]
    if (answer === 'ok') {
      success({ coords: { ...HERE, accuracy: 20 } } as GeolocationPosition)
    } else {
      error?.({ code: answer, message: '' } as GeolocationPositionError)
    }
  })
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  })
}

interface Server {
  profile: UserProfileDto
  nearby: (radius: number) => Response | Promise<Response>
  putGym?: () => Promise<Response> | Response
  requests: Array<{ method: string; url: string; body?: unknown }>
}

function mockApi(server: Server) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined
      server.requests.push({ method, url, body })
      const path = url.split('?')[0]
      if (path?.endsWith('/api/user-profiles/me') && method === 'GET') {
        return jsonResponse(200, server.profile)
      }
      if (path?.endsWith('/api/gyms/nearby')) {
        return server.nearby(Number(new URL(url, 'http://x').searchParams.get('radius')))
      }
      if (path?.endsWith('/api/user-profiles/me/preferred-gym') && method === 'PUT') {
        const res = await (server.putGym?.() ?? new Response(null, { status: 204 }))
        if (res.ok) {
          const gym = body as {
            name: string
            address: string | null
            latitude: number
            longitude: number
          }
          server.profile = {
            ...server.profile,
            preferredGymName: gym.name,
            preferredGymAddress: gym.address,
            preferredGymLatitude: gym.latitude,
            preferredGymLongitude: gym.longitude,
          }
        }
        return res
      }
      if (path?.endsWith('/api/user-profiles/me/preferred-gym') && method === 'DELETE') {
        server.profile = {
          ...server.profile,
          preferredGymName: null,
          preferredGymAddress: null,
          preferredGymLatitude: null,
          preferredGymLongitude: null,
        }
        return new Response(null, { status: 204 })
      }
      throw new Error(`unexpected ${method} ${url}`)
    }),
  )
}

function newServer(overrides: Partial<Server> = {}): Server {
  return { profile, nearby: () => jsonResponse(200, gyms), requests: [], ...overrides }
}

const nearbyCalls = (server: Server) => server.requests.filter((r) => r.url.includes('/nearby'))
const plain = (s: string | null) => (s ?? '').replace(/\s/g, ' ')

function renderPage() {
  return renderRoute(
    '/gyms',
    <>
      <GymsPage />
      <Toaster />
    </>,
  )
}

beforeEach(() => {
  // jsdom has no pointer capture; sonner calls it when the toast's "Anuleaza" is pressed.
  Object.assign(Element.prototype, {
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
  })
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true })
})

afterEach(() => {
  // Sonner keeps active toasts in module state and replays them to the next Toaster.
  toast.dismiss()
  Reflect.deleteProperty(navigator, 'geolocation')
  Reflect.deleteProperty(window, 'isSecureContext')
})

describe('GymsPage: location', () => {
  it('never asks for the location on load, only when the button is pressed', async () => {
    mockGeolocation('ok')
    const server = newServer()
    mockApi(server)
    renderPage()

    expect(await screen.findByText('Sala Veche')).toBeInTheDocument()
    expect(getCurrentPosition).not.toHaveBeenCalled()
    expect(nearbyCalls(server)).toHaveLength(0)

    await userEvent.click(screen.getByRole('button', { name: 'Foloseste locatia mea' }))
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('3 sali gasite in 2 km')).toBeInTheDocument()
    expect(nearbyCalls(server)[0]?.url).toContain('lat=45.65&lng=25.6&radius=2000')
    expect(screen.getByRole('button', { name: 'Actualizeaza locatia' })).toBeInTheDocument()
  })

  it.each([
    [1, 'Accesul la locatie este blocat', /setarile browserului/],
    [2, 'Nu am putut afla locatia', /GPS/],
    [3, 'Locatia a durat prea mult', /Semnalul poate fi slab/],
  ] as const)('error code %i explains itself and retries', async (code, title, text) => {
    mockGeolocation(code, 'ok')
    mockApi(newServer())
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText(title)).toBeInTheDocument()
    expect(within(alert).getByText(text)).toBeInTheDocument()

    await userEvent.click(within(alert).getByRole('button', { name: 'Reincearca' }))
    expect(getCurrentPosition).toHaveBeenCalledTimes(2)
    expect(await screen.findByText('3 sali gasite in 2 km')).toBeInTheDocument()
    expect(screen.queryByText(title)).not.toBeInTheDocument()
  })

  it('explains that http on the LAN cannot use location, without asking the browser', async () => {
    mockGeolocation('ok')
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true })
    mockApi(newServer())
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))
    expect(await screen.findByText('Locatia merge doar pe https')).toBeInTheDocument()
    expect(getCurrentPosition).not.toHaveBeenCalled()
  })

  it('reports a browser without geolocation', async () => {
    mockApi(newServer())
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))
    expect(await screen.findByText('Browserul nu poate afla locatia')).toBeInTheDocument()
  })
})

describe('GymsPage: results', () => {
  it('lists gyms nearest first with ro-RO distances, marks the current gym, drops unsafe links', async () => {
    mockGeolocation('ok')
    mockApi(newServer())
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))

    const cards = await screen.findAllByRole('article')
    const [near, far, saved] = cards as [HTMLElement, HTMLElement, HTMLElement]
    expect(cards.map((c) => within(c).getByRole('heading').textContent)).toEqual([
      'Sala Aproape',
      'Sala Departe',
      'Sala Veche',
    ])
    expect(plain(near.textContent)).toContain('440 m')
    expect(plain(far.textContent)).toContain('2,2 km')

    // The saved gym: a "Sala ta" badge instead of the set button.
    expect(within(saved).getByText('Sala ta')).toBeInTheDocument()
    expect(within(saved).queryByRole('button', { name: 'Seteaza ca sala mea' })).toBeNull()
    expect(within(near).getByRole('button', { name: 'Seteaza ca sala mea' })).toBeInTheDocument()

    // OSM website "javascript:…" is not linked; the map link is.
    expect(within(near).queryByRole('link', { name: 'Site' })).toBeNull()
    expect(within(near).getByRole('link', { name: 'Harta' })).toHaveAttribute(
      'href',
      'https://www.openstreetmap.org/?mlat=45.654&mlon=25.6#map=17/45.654/25.6',
    )
    expect(plain(screen.getByText(/^Distanta:/).textContent)).toBe('Distanta: 5,6 km')
  })

  it('radius stepper: 0.5 km steps between 0.5 and 5 km, one request after the taps settle', async () => {
    mockGeolocation('ok')
    const server = newServer()
    mockApi(server)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))
    await screen.findByText('3 sali gasite in 2 km')

    const group = screen.getByRole('group', { name: 'Raza de cautare' })
    const less = within(group).getByRole('button', { name: 'Scade raza' })
    const more = within(group).getByRole('button', { name: 'Mareste raza' })
    const value = () => plain(within(group).getByRole('status').textContent)

    for (let i = 0; i < 3; i++) await userEvent.click(less)
    expect(value()).toBe('0,5 km')
    expect(less).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(less)
    expect(value()).toBe('0,5 km')

    await waitFor(() => expect(nearbyCalls(server).at(-1)?.url).toContain('radius=500'))
    // 3 quick taps from 2 km made a single request, not one per step.
    expect(nearbyCalls(server).map((r) => r.url.match(/radius=(\d+)/)?.[1])).toEqual([
      '2000',
      '500',
    ])

    for (let i = 0; i < 12; i++) await userEvent.click(more)
    expect(value()).toBe('5 km')
    expect(more).toHaveAttribute('aria-disabled', 'true')
    await waitFor(() => expect(nearbyCalls(server).at(-1)?.url).toContain('radius=5000'))
  })

  it('pressing the location button right after a tap searches the new radius, not the old one', async () => {
    mockGeolocation('ok')
    const server = newServer()
    mockApi(server)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Scade raza' }))
    await userEvent.click(screen.getByRole('button', { name: 'Foloseste locatia mea' }))

    expect(await screen.findByText(/3 sali gasite in 1,5/)).toBeInTheDocument()
    expect(nearbyCalls(server).map((r) => r.url.match(/radius=(\d+)/)?.[1])).toEqual(['1500'])
  })

  it('empty state offers a larger radius', async () => {
    mockGeolocation('ok')
    const server = newServer({ nearby: (r) => jsonResponse(200, r < 3000 ? [] : gyms) })
    mockApi(server)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))

    expect(plain((await screen.findByText(/^Nicio sala in/)).textContent)).toBe(
      'Nicio sala in 2 km',
    )
    await userEvent.click(screen.getByRole('button', { name: /Cauta in 3 km/ }))
    expect(await screen.findByText(/3 sali gasite in 3/)).toBeInTheDocument()
  })

  it('error state retries the search', async () => {
    mockGeolocation('ok')
    let fail = true
    const server = newServer({
      nearby: () =>
        fail ? new Response('Invalid coordinates.', { status: 400 }) : jsonResponse(200, gyms),
    })
    mockApi(server)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))

    expect(await screen.findByText('Nu am putut cauta salile')).toBeInTheDocument()
    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Reincearca' }))
    expect(await screen.findByText('3 sali gasite in 2 km')).toBeInTheDocument()
  })

  it('shows a calm note that a busy map service can take up to a minute', async () => {
    mockGeolocation('ok')
    mockApi(newServer({ nearby: () => new Promise<Response>(() => undefined) }))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))

    // A polite status message, not an alert.
    // (An <output> element: its role "status" is implicit, so check the role, not the attribute.)
    const note = await screen.findByText(/poate dura pana la un minut/)
    expect(screen.getAllByRole('status')).toContain(note)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('a 503 shows the error at once, without an automatic retry', async () => {
    mockGeolocation('ok')
    const server = newServer({
      nearby: () => jsonResponse(503, { status: 503, title: 'SERVICE_UNAVAILABLE' }),
    })
    mockApi(server)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))

    expect(await screen.findByText('Nu am putut cauta salile')).toBeInTheDocument()
    expect(screen.getByText(/aglomerat acum/)).toBeInTheDocument()
    expect(nearbyCalls(server)).toHaveLength(1)
  })

  it('retries once by itself when the server could not be reached', async () => {
    mockGeolocation('ok')
    let calls = 0
    const server = newServer({
      nearby: () => {
        calls += 1
        if (calls === 1) throw new TypeError('Failed to fetch')
        return jsonResponse(200, gyms)
      },
    })
    mockApi(server)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))

    expect(
      await screen.findByText('3 sali gasite in 2 km', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(calls).toBe(2)
  })

  it('error messages say what failed', () => {
    expect(nearbyErrorMessage(new ApiError(0, null))).toMatch(/internetul/)
    expect(nearbyErrorMessage(new ApiError(503, null))).toMatch(/OpenStreetMap/)
    expect(nearbyErrorMessage(new ApiError(400, null))).toMatch(/Reincearca/)
  })
})

describe('GymsPage: set as my gym', () => {
  async function showResults(server: Server) {
    mockGeolocation('ok')
    mockApi(server)
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: 'Foloseste locatia mea' }))
    return screen.findByRole('article', { name: 'Sala Aproape' })
  }

  it('marks the new gym at once (optimistic), then undo puts the previous gym back', async () => {
    // Hold only the first PUT (the set) so the optimistic state is visible; the undo goes through.
    let release: () => void = () => undefined
    let puts = 0
    const server = newServer({
      putGym: () =>
        puts++ === 0
          ? new Promise<Response>((resolve) => {
              release = () => resolve(new Response(null, { status: 204 }))
            })
          : new Response(null, { status: 204 }),
    })
    const card = await showResults(server)
    await userEvent.click(within(card).getByRole('button', { name: 'Seteaza ca sala mea' }))

    // Before the server answers: the list and the top card already show the new gym.
    expect(await within(card).findByText('Sala ta')).toBeInTheDocument()
    const current = screen.getByRole('region', { name: 'Sala ta acum' })
    expect(within(current).getByText('Sala Aproape')).toBeInTheDocument()
    expect(server.requests.find((r) => r.method === 'PUT')?.body).toEqual({
      name: 'Sala Aproape',
      address: null, // empty OSM address is sent as "no address"
      latitude: 45.654,
      longitude: 25.6,
    })

    release()
    expect(await screen.findByText('Sala ta a fost schimbata.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Anuleaza' }))

    expect(await screen.findByText('Am pus inapoi sala de dinainte.')).toBeInTheDocument()
    expect(server.requests.filter((r) => r.method === 'PUT').at(-1)?.body).toEqual({
      name: 'Sala Veche',
      address: 'Strada Veche 1',
      latitude: 45.7,
      longitude: 25.6,
    })
    await waitFor(() =>
      expect(
        within(screen.getByRole('region', { name: 'Sala ta acum' })).getByText('Sala Veche'),
      ).toBeInTheDocument(),
    )
    expect(within(card).getByRole('button', { name: 'Seteaza ca sala mea' })).toBeInTheDocument()
  })

  it('two quick changes leave one toast, whose undo restores the gym before the newest change', async () => {
    const server = newServer()
    const card = await showResults(server)
    await userEvent.click(within(card).getByRole('button', { name: 'Seteaza ca sala mea' }))
    await screen.findByText('Sala ta a fost schimbata.')
    const far = screen.getByRole('article', { name: 'Sala Departe' })
    await userEvent.click(within(far).getByRole('button', { name: 'Seteaza ca sala mea' }))
    await waitFor(() => expect(within(far).getByText('Sala ta')).toBeInTheDocument())

    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Anuleaza' })).toHaveLength(1))
    await userEvent.click(screen.getByRole('button', { name: 'Anuleaza' }))
    expect(await screen.findByText('Am pus inapoi sala de dinainte.')).toBeInTheDocument()
    expect(server.requests.filter((r) => r.method === 'PUT').at(-1)?.body).toMatchObject({
      name: 'Sala Aproape',
    })
  })

  it('rolls back and says so when the save fails', async () => {
    const server = newServer({ putGym: () => new Response(null, { status: 500 }) })
    const card = await showResults(server)
    await userEvent.click(within(card).getByRole('button', { name: 'Seteaza ca sala mea' }))

    expect(await screen.findByText('Nu am putut salva sala. Incearca din nou.')).toBeInTheDocument()
    const current = screen.getByRole('region', { name: 'Sala ta acum' })
    expect(within(current).getByText('Sala Veche')).toBeInTheDocument()
    expect(within(card).queryByText('Sala ta')).toBeNull()
  })

  it('undo clears the gym when there was none before', async () => {
    const server = newServer({
      profile: {
        ...profile,
        preferredGymName: null,
        preferredGymAddress: null,
        preferredGymLatitude: null,
        preferredGymLongitude: null,
      },
    })
    const card = await showResults(server)
    expect(screen.getByText(/Nu ai ales inca o sala/)).toBeInTheDocument()
    await userEvent.click(within(card).getByRole('button', { name: 'Seteaza ca sala mea' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Anuleaza' }))

    expect(await screen.findByText('Nu mai ai o sala aleasa.')).toBeInTheDocument()
    expect(server.requests.some((r) => r.method === 'DELETE')).toBe(true)
    expect(await screen.findByText(/Nu ai ales inca o sala/)).toBeInTheDocument()
  })
})
