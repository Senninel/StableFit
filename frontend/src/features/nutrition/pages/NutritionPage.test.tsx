import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  FoodNutritionDto,
  FoodSearchResultDto,
  NutritionEntryDto,
  UserProfileDto,
} from '@/api/generated/model'
import { Toaster } from '@/shared/ui/sonner'
import { jsonResponse, renderRoute } from '@/test/render'

import NutritionPage from './NutritionPage'

const profile: UserProfileDto = {
  id: 'p1',
  userId: 'u1',
  username: 'ana.pop',
  name: 'Ana Pop',
  email: 'ana@exemplu.ro',
  goal: 1,
  scheduleDays: [1],
  dailyCalorieTarget: 2000,
}

const entry = (overrides: Partial<NutritionEntryDto>): NutritionEntryDto => ({
  id: 'e1',
  mealType: 0,
  foodName: 'rolled oats',
  calories: 300,
  proteinGrams: 10,
  carbGrams: 54,
  fatGrams: 5,
  servingDescription: '80 g',
  date: '2026-12-06',
  ...overrides,
})

const results: FoodSearchResultDto[] = [
  { spoonacularId: 1123, name: 'egg', imageUrl: 'https://img.test/egg.jpg' },
  { spoonacularId: 1124, name: 'egg white', imageUrl: null },
]

const egg = (grams: number): FoodNutritionDto => ({
  name: 'egg',
  calories: 1.43 * grams,
  proteinGrams: 0.126 * grams,
  carbGrams: 0.0072 * grams,
  fatGrams: 0.095 * grams,
})

type Handler = (url: URL, init?: RequestInit) => Response | Promise<Response>

interface Server {
  profile: () => Response
  diary: Map<string, NutritionEntryDto[]>
  diaryGet?: Handler
  search: Handler
  food: Handler
  post?: Handler
  remove?: Handler
  requests: Array<{ method: string; url: string; body?: unknown }>
}

let nextId = 100

function mockApi(server: Server) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (raw: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined
      server.requests.push({ method, url: raw, body })
      const url = new URL(raw, 'http://x')
      const path = url.pathname
      if (path === '/api/user-profiles/me') return server.profile()
      if (path === '/api/nutrition/diary' && method === 'GET') {
        if (server.diaryGet) return server.diaryGet(url, init)
        return jsonResponse(200, server.diary.get(url.searchParams.get('date') ?? '') ?? [])
      }
      if (path === '/api/nutrition/diary' && method === 'POST') {
        if (server.post) return server.post(url, init)
        const request = body as Omit<NutritionEntryDto, 'id'>
        const created = { ...request, id: `n${nextId++}` }
        server.diary.set(request.date, [...(server.diary.get(request.date) ?? []), created])
        return jsonResponse(201, created)
      }
      if (path.startsWith('/api/nutrition/diary/') && method === 'DELETE') {
        if (server.remove) return server.remove(url, init)
        const id = path.split('/').pop()
        for (const [date, list] of server.diary) {
          server.diary.set(
            date,
            list.filter((e) => e.id !== id),
          )
        }
        return new Response(null, { status: 204 })
      }
      if (path === '/api/nutrition/search') return server.search(url, init)
      if (path.startsWith('/api/nutrition/food/')) return server.food(url, init)
      throw new Error(`unexpected ${method} ${raw}`)
    }),
  )
}

function newServer(overrides: Partial<Server> = {}): Server {
  return {
    profile: () => jsonResponse(200, profile),
    diary: new Map([['2026-12-06', [entry({})]]]),
    search: (url) =>
      jsonResponse(200, (url.searchParams.get('query') ?? '').startsWith('egg') ? results : []),
    food: (url) => jsonResponse(200, egg(Number(url.searchParams.get('grams')))),
    requests: [],
    ...overrides,
  }
}

const calls = (server: Server, part: string, method = 'GET') =>
  server.requests.filter((r) => r.url.includes(part) && r.method === method)
const plain = (s: string | null | undefined) => (s ?? '').replace(/\s/g, ' ')

function renderPage(initialEntry = '/nutrition') {
  return renderRoute(
    '/nutrition',
    <>
      <NutritionPage />
      <Toaster />
    </>,
    initialEntry,
  )
}

/** Fakes only the clock (Date), so debounce timers still run for real. */
function setNow(localTime: Date) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(localTime)
}

beforeEach(() => {
  // jsdom has no pointer capture; sonner calls it when the toast's "Anuleaza" is pressed.
  Object.assign(Element.prototype, {
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
  })
  setNow(new Date(2026, 11, 6, 9, 15))
})

afterEach(() => {
  toast.dismiss()
  vi.useRealTimers()
})

async function openSheetFor(meal: string) {
  const card = await screen.findByRole('region', { name: meal })
  await userEvent.click(within(card).getByRole('button', { name: `Adauga aliment la ${meal}` }))
  return screen.findByRole('dialog', { name: 'Adauga aliment' })
}

/** The meal chips of the sheet, and which one is selected. */
function mealChips(sheet: HTMLElement) {
  const group = within(sheet).getByRole('group', { name: 'Masa' })
  const pressed = within(group)
    .getAllByRole('button')
    .filter((chip) => chip.getAttribute('aria-pressed') === 'true')
    .map((chip) => chip.textContent)
  return { group, pressed }
}

describe('NutritionPage: day and summary', () => {
  it('loads the local date, shows the summary, meals and entries', async () => {
    const server = newServer()
    mockApi(server)
    renderPage()

    const day = screen.getByRole('navigation', { name: 'Alege ziua' })
    expect(day).toHaveTextContent('Azi')
    expect(day).toHaveTextContent('duminica, 6 decembrie')
    expect(screen.getByLabelText('Se incarca jurnalul')).toBeInTheDocument()

    const breakfast = await screen.findByRole('region', { name: 'Mic dejun' })
    expect(within(breakfast).getByText('Rolled oats')).toBeInTheDocument()
    expect(within(breakfast).getByText('80 g')).toBeInTheDocument()
    expect(calls(server, '/api/nutrition/diary?')[0]?.url).toContain('date=2026-12-06')

    const summary = screen.getByRole('region', { name: 'Rezumatul zilei' })
    await waitFor(() => expect(plain(summary.textContent)).toContain('Mai ai 1.700 kcal'))
    expect(plain(summary.textContent)).toContain('Tinta: 2.000 kcal')
    expect(plain(summary.textContent)).toContain('10 g')
    expect(screen.queryByText('Nimic notat in aceasta zi')).not.toBeInTheDocument()
    for (const meal of ['Pranz', 'Cina', 'Gustari']) {
      expect(
        within(screen.getByRole('region', { name: meal })).getByText('Nimic adaugat inca.'),
      ).toBeInTheDocument()
    }
  })

  it('uses the local date just after midnight, not the UTC one', async () => {
    setNow(new Date(2026, 11, 6, 0, 30))
    const server = newServer()
    mockApi(server)
    renderPage()

    await screen.findByRole('region', { name: 'Mic dejun' })
    expect(calls(server, '/api/nutrition/diary?')[0]?.url).toContain('date=2026-12-06')
  })

  it('moves between days and back to today', async () => {
    const server = newServer()
    mockApi(server)
    const { router } = renderPage()
    await screen.findByText('Rolled oats')

    await userEvent.click(screen.getByRole('button', { name: 'Ziua anterioara' }))
    const day = screen.getByRole('navigation', { name: 'Alege ziua' })
    expect(day).toHaveTextContent('Ieri')
    expect(day).toHaveTextContent('sambata, 5 decembrie')
    expect(router.state.location.search).toBe('?date=2026-12-05')
    expect(await screen.findByText('Nimic notat in aceasta zi')).toBeInTheDocument()

    expect(screen.queryByRole('button', { name: 'Azi' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Ziua urmatoare' }))
    expect(day).toHaveTextContent('Azi')
    expect(router.state.location.search).toBe('')
    expect(await screen.findByText('Rolled oats')).toBeInTheDocument()
  })

  it('stops the next-day arrow at today', async () => {
    mockApi(newServer())
    const { router } = renderPage()
    await screen.findByText('Rolled oats')

    const next = screen.getByRole('button', { name: 'Ziua urmatoare' })
    expect(next).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(next)
    expect(router.state.location.search).toBe('')

    await userEvent.click(screen.getByRole('button', { name: 'Ziua anterioara' }))
    expect(next).not.toHaveAttribute('aria-disabled', 'true')
  })

  it('jumps to a day picked in the date picker, never past today', async () => {
    const server = newServer()
    mockApi(server)
    const { router } = renderPage()
    await screen.findByText('Rolled oats')

    const picker = screen.getByLabelText(/^Alege data din calendar/)
    expect(picker).toHaveAttribute('type', 'date')
    expect(picker).toHaveAttribute('max', '2026-12-06')
    expect(picker).toHaveValue('2026-12-06')
    expect(picker).toHaveAccessibleName(
      'Alege data din calendar. Ziua aleasa: duminica, 6 decembrie',
    )

    // A click opens the native picker where the browser supports showPicker (jsdom does not).
    await userEvent.click(picker)

    fireEvent.change(picker, { target: { value: '2026-11-20' } })
    expect(router.state.location.search).toBe('?date=2026-11-20')
    expect(screen.getByRole('navigation', { name: 'Alege ziua' })).toHaveTextContent(
      'vineri, 20 noiembrie',
    )
    await waitFor(() => expect(calls(server, 'date=2026-11-20')).not.toHaveLength(0))

    // Where a picker ignores max, a future day (or a cleared field) changes nothing.
    fireEvent.change(picker, { target: { value: '2026-12-24' } })
    fireEvent.change(picker, { target: { value: '' } })
    expect(router.state.location.search).toBe('?date=2026-11-20')
  })

  it('opens the day from the URL and ignores an invalid one', async () => {
    const server = newServer()
    mockApi(server)
    renderPage('/nutrition?date=2026-11-02')
    expect(screen.getByRole('navigation', { name: 'Alege ziua' })).toHaveTextContent(
      'luni, 2 noiembrie',
    )
    await screen.findByText('Nimic notat in aceasta zi')
    expect(calls(server, 'date=2026-11-02')).not.toHaveLength(0)
  })

  it('falls back to today for a future date in the URL', async () => {
    const server = newServer()
    mockApi(server)
    renderPage('/nutrition?date=2026-12-07')
    expect(screen.getByRole('navigation', { name: 'Alege ziua' })).toHaveTextContent('Azi')
    expect(await screen.findByText('Rolled oats')).toBeInTheDocument()
    expect(calls(server, 'date=2026-12-07')).toHaveLength(0)
  })

  it('falls back to today for an invalid date in the URL', async () => {
    mockApi(newServer())
    renderPage('/nutrition?date=2026-02-30')
    expect(screen.getByRole('navigation', { name: 'Alege ziua' })).toHaveTextContent('Azi')
    expect(await screen.findByText('Rolled oats')).toBeInTheDocument()
  })

  it('asks to set a target in the profile when there is none', async () => {
    mockApi(
      newServer({ profile: () => jsonResponse(200, { ...profile, dailyCalorieTarget: null }) }),
    )
    renderPage()

    expect(await screen.findByText(/Nu ai setat o tinta zilnica de calorii/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Seteaza tinta in profil' })).toHaveAttribute(
      'href',
      '/profile',
    )
  })

  it('keeps the diary usable when the profile fails', async () => {
    mockApi(newServer({ profile: () => jsonResponse(500, { status: 500 }) }))
    renderPage()

    expect(await screen.findByText(/Nu am putut incarca tinta ta zilnica/)).toBeInTheDocument()
    expect(screen.getByText('Rolled oats')).toBeInTheDocument()
  })

  it('shows the excess over the target with an icon and words', async () => {
    const server = newServer()
    server.diary.set('2026-12-06', [entry({ calories: 2150.4 })])
    mockApi(server)
    renderPage()

    const summary = await screen.findByRole('region', { name: 'Rezumatul zilei' })
    await waitFor(() => expect(plain(summary.textContent)).toContain('Peste tinta cu 150 kcal'))
  })

  it('explains a failed diary and retries', async () => {
    let fail = true
    const server = newServer({
      diaryGet: () => (fail ? jsonResponse(500, { status: 500 }) : jsonResponse(200, [entry({})])),
    })
    mockApi(server)
    renderPage()

    expect(await screen.findByText('Jurnalul nu s-a incarcat')).toBeInTheDocument()
    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Reincearca' }))
    expect(await screen.findByText('Rolled oats')).toBeInTheDocument()
  }, 10_000)

  it('names a network failure', async () => {
    mockApi(newServer({ diaryGet: () => Promise.reject(new TypeError('offline')) }))
    renderPage()
    expect(
      await screen.findByText(/Verifica internetul/, {}, { timeout: 5000 }),
    ).toBeInTheDocument()
  }, 10_000)
})

describe('NutritionPage: delete with undo', () => {
  it('removes the entry at once and puts it back from the toast', async () => {
    const server = newServer()
    mockApi(server)
    renderPage()

    const breakfast = await screen.findByRole('region', { name: 'Mic dejun' })
    await userEvent.click(within(breakfast).getByRole('button', { name: 'Sterge Rolled oats' }))
    expect(within(breakfast).queryByText('Rolled oats')).not.toBeInTheDocument()
    expect(await screen.findByText('Aliment sters.')).toBeInTheDocument()
    expect(calls(server, '/api/nutrition/diary/e1', 'DELETE')).toHaveLength(1)

    const undo = screen.getByRole('button', { name: 'Anuleaza' })
    await userEvent.click(undo)
    await userEvent.click(undo).catch(() => undefined)
    expect(await screen.findByText('Am pus inapoi alimentul.')).toBeInTheDocument()
    expect(await within(breakfast).findByText('Rolled oats')).toBeInTheDocument()

    const posts = calls(server, '/api/nutrition/diary', 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0]?.body).toEqual({
      mealType: 0,
      foodName: 'rolled oats',
      calories: 300,
      proteinGrams: 10,
      carbGrams: 54,
      fatGrams: 5,
      servingDescription: '80 g',
      date: '2026-12-06',
    })
  })

  it('puts the entry back and says so when the delete fails', async () => {
    mockApi(newServer({ remove: () => jsonResponse(500, { status: 500 }) }))
    renderPage()

    const breakfast = await screen.findByRole('region', { name: 'Mic dejun' })
    await userEvent.click(within(breakfast).getByRole('button', { name: 'Sterge Rolled oats' }))
    expect(
      await screen.findByText('Nu am putut sterge alimentul. Incearca din nou.'),
    ).toBeInTheDocument()
    expect(await within(breakfast).findByText('Rolled oats')).toBeInTheDocument()
  })

  it('says so when the undo fails', async () => {
    mockApi(newServer({ post: () => jsonResponse(500, { status: 500 }) }))
    renderPage()

    const breakfast = await screen.findByRole('region', { name: 'Mic dejun' })
    await userEvent.click(within(breakfast).getByRole('button', { name: 'Sterge Rolled oats' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Anuleaza' }))
    expect(await screen.findByText(/Nu am putut pune inapoi alimentul/)).toBeInTheDocument()
  })
})

describe('NutritionPage: add food', () => {
  it('searches after typing stops, picks a result, follows the amount and adds it', async () => {
    const server = newServer()
    mockApi(server)
    renderPage()

    const sheet = await openSheetFor('Pranz')
    expect(within(sheet).getByText('duminica, 6 decembrie')).toBeInTheDocument()
    expect(mealChips(sheet).pressed).toEqual(['Pranz'])
    const search = within(sheet).getByLabelText('Cauta aliment')
    await userEvent.type(search, 'e')
    expect(within(sheet).getByText(/Scrie cel putin 2 litere/)).toBeInTheDocument()
    await userEvent.type(search, 'gg')
    expect(within(sheet).getByLabelText('Se cauta alimentele')).toBeInTheDocument()

    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg' }))
    expect(calls(server, '/api/nutrition/search').map((r) => r.url)).toEqual([
      '/api/nutrition/search?query=egg',
    ])
    const values = await within(sheet).findByRole('region', { name: 'Valori nutritionale' })
    await waitFor(() => expect(values).toHaveTextContent('143 kcal'))

    const grams = within(sheet).getByLabelText('Cantitate (g)')
    await userEvent.clear(grams)
    await userEvent.type(grams, '200')
    // The button waits, disabled and busy, for the values of the new amount.
    const waiting = within(sheet).getByRole('button', { name: 'Se calculeaza valorile...' })
    expect(waiting).toBeDisabled()
    expect(waiting).toHaveAttribute('aria-busy', 'true')
    await userEvent.type(grams, '{Enter}')
    await waitFor(() => expect(values).toHaveTextContent('286 kcal'))
    expect(calls(server, '/api/nutrition/food/1123').map((r) => r.url)).toEqual([
      '/api/nutrition/food/1123?grams=100',
      '/api/nutrition/food/1123?grams=200',
    ])

    await userEvent.click(within(sheet).getByRole('button', { name: 'Adauga la Pranz' }))
    expect(await screen.findByText('Adaugat la Pranz.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(calls(server, '/api/nutrition/diary', 'POST')[0]?.body).toEqual({
      mealType: 1,
      foodName: 'egg',
      calories: 286,
      proteinGrams: 25.2,
      carbGrams: 1.44,
      fatGrams: 19,
      servingDescription: '200 g',
      date: '2026-12-06',
    })
    const lunch = screen.getByRole('region', { name: 'Pranz' })
    expect(await within(lunch).findByText('Egg')).toBeInTheDocument()
  }, 15_000)

  it('validates the amount and sends a custom description', async () => {
    const server = newServer()
    mockApi(server)
    renderPage()

    const sheet = await openSheetFor('Cina')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg white' }))
    const grams = within(sheet).getByLabelText('Cantitate (g)')
    await userEvent.clear(grams)
    await userEvent.type(grams, '12,5')
    await userEvent.tab()
    expect(
      await within(sheet).findByText('Introdu un numar intreg de grame, de exemplu 150.'),
    ).toBeInTheDocument()
    expect(grams).toHaveAttribute('aria-invalid', 'true')

    await userEvent.clear(grams)
    await userEvent.type(grams, '50')
    await userEvent.type(within(sheet).getByLabelText('Descriere (optional)'), '1 ou')
    const values = within(sheet).getByRole('region', { name: 'Valori nutritionale' })
    await waitFor(() => expect(values).toHaveTextContent('72 kcal'))
    await waitFor(() => expect(values).toHaveAttribute('aria-busy', 'false'))
    await userEvent.click(within(sheet).getByRole('button', { name: 'Adauga la Cina' }))
    await screen.findByText('Adaugat la Cina.')
    expect(calls(server, '/api/nutrition/diary', 'POST')[0]?.body).toMatchObject({
      mealType: 2,
      servingDescription: '1 ou',
    })
  }, 15_000)

  it('goes back to the results with the query kept', async () => {
    mockApi(newServer())
    renderPage()

    const sheet = await openSheetFor('Gustari')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg' }))
    await userEvent.click(within(sheet).getByRole('button', { name: 'Inapoi la cautare' }))
    expect(within(sheet).getByLabelText('Cauta aliment')).toHaveValue('egg')
    expect(await within(sheet).findByRole('button', { name: 'Egg white' })).toBeInTheDocument()
  })

  it('says when nothing was found', async () => {
    mockApi(newServer())
    renderPage()

    const sheet = await openSheetFor('Gustari')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'zzz')
    expect(await within(sheet).findByText('Niciun aliment gasit')).toBeInTheDocument()
    expect(within(sheet).getByText(/Nu am gasit nimic pentru "zzz"/)).toBeInTheDocument()
  })

  it('explains the daily limit without a useless retry', async () => {
    const server = newServer({
      search: () => jsonResponse(503, { status: 503, title: 'QUOTA_EXCEEDED' }),
    })
    mockApi(server)
    renderPage()

    const sheet = await openSheetFor('Gustari')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    expect(await within(sheet).findByText('Limita zilnica atinsa')).toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: 'Reincearca' })).not.toBeInTheDocument()
    // Never retried: each retry would spend quota again.
    expect(calls(server, '/api/nutrition/search')).toHaveLength(1)
  })

  it('retries a failed search on request', async () => {
    let fail = true
    const server = newServer({
      search: () =>
        fail
          ? jsonResponse(503, { status: 503, title: 'SERVICE_UNAVAILABLE' })
          : jsonResponse(200, results),
    })
    mockApi(server)
    renderPage()

    const sheet = await openSheetFor('Gustari')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    expect(await within(sheet).findByText(/nu raspunde acum/)).toBeInTheDocument()
    fail = false
    await userEvent.click(within(sheet).getByRole('button', { name: 'Reincearca' }))
    expect(await within(sheet).findByRole('button', { name: 'Egg' })).toBeInTheDocument()
  })

  it('shows the daily limit when the food values hit it', async () => {
    mockApi(newServer({ food: () => jsonResponse(503, { status: 503, title: 'QUOTA_EXCEEDED' }) }))
    renderPage()

    const sheet = await openSheetFor('Gustari')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg' }))
    expect(await within(sheet).findByText('Limita zilnica atinsa')).toBeInTheDocument()
  })

  it('retries failed food values on request', async () => {
    let fail = true
    mockApi(
      newServer({
        food: (url) =>
          fail
            ? jsonResponse(404, { status: 404 })
            : jsonResponse(200, egg(Number(url.searchParams.get('grams')))),
      }),
    )
    renderPage()

    const sheet = await openSheetFor('Gustari')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg' }))
    expect(await within(sheet).findByText(/Nu am gasit valorile nutritionale/)).toBeInTheDocument()
    fail = false
    await userEvent.click(within(sheet).getByRole('button', { name: 'Reincearca' }))
    expect(await within(sheet).findByText('143 kcal')).toBeInTheDocument()
  })

  it('blocks an entry above 10 000 kcal', async () => {
    const server = newServer({
      food: () => jsonResponse(200, { ...egg(100), calories: 12_000 }),
    })
    mockApi(server)
    renderPage()

    const sheet = await openSheetFor('Gustari')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg' }))
    expect(await within(sheet).findByText(/cel mult 10.000 kcal/)).toBeInTheDocument()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Adauga la Gustari' }))
    expect(calls(server, '/api/nutrition/diary', 'POST')).toHaveLength(0)
  })

  it('shows the server error for the description, and a toast for other failures', async () => {
    let answer = jsonResponse(400, {
      status: 400,
      errors: { ServingDescription: ['The length must be 50 characters or fewer.'] },
    })
    mockApi(newServer({ post: () => answer }))
    renderPage()

    const sheet = await openSheetFor('Gustari')
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg' }))
    await within(sheet).findByText('143 kcal')
    await waitFor(() =>
      expect(within(sheet).getByRole('region', { name: 'Valori nutritionale' })).toHaveAttribute(
        'aria-busy',
        'false',
      ),
    )
    await userEvent.click(within(sheet).getByRole('button', { name: 'Adauga la Gustari' }))
    expect(
      await within(sheet).findByText('Descrierea poate avea cel mult 50 de caractere.'),
    ).toBeInTheDocument()

    answer = jsonResponse(500, { status: 500 })
    await userEvent.click(within(sheet).getByRole('button', { name: 'Adauga la Gustari' }))
    expect(
      await screen.findByText('Nu am putut adauga alimentul. Incearca din nou.'),
    ).toBeInTheDocument()
  })

  it('preselects the meal of the hour from an empty today, and closes with Inchide', async () => {
    setNow(new Date(2026, 11, 6, 19, 0))
    mockApi(newServer({ diary: new Map() }))
    renderPage()

    await userEvent.click(await screen.findByRole('button', { name: 'Adauga primul aliment' }))
    const sheet = await screen.findByRole('dialog', { name: 'Adauga aliment' })
    expect(mealChips(sheet).pressed).toEqual(['Cina'])
    await userEvent.click(within(sheet).getByRole('button', { name: 'Inchide' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('on another day preselects no meal and asks for one before adding', async () => {
    const server = newServer({ diary: new Map() })
    mockApi(server)
    renderPage('/nutrition?date=2026-12-01')

    await userEvent.click(await screen.findByRole('button', { name: 'Adauga primul aliment' }))
    const sheet = await screen.findByRole('dialog', { name: 'Adauga aliment' })
    expect(mealChips(sheet).pressed).toEqual([])

    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg' }))
    await within(sheet).findByText('143 kcal')
    const add = await within(sheet).findByRole('button', { name: 'Adauga aliment' })
    await waitFor(() => expect(add).toBeEnabled())
    await userEvent.click(add)

    expect(
      await within(sheet).findByText('Alege masa la care adaugi alimentul.'),
    ).toBeInTheDocument()
    const { group } = mealChips(sheet)
    expect(group).toHaveAttribute('aria-invalid', 'true')
    expect(within(group).getByRole('button', { name: 'Mic dejun' })).toHaveFocus()
    expect(calls(server, '/api/nutrition/diary', 'POST')).toHaveLength(0)

    await userEvent.click(within(group).getByRole('button', { name: 'Gustari' }))
    expect(
      within(sheet).queryByText('Alege masa la care adaugi alimentul.'),
    ).not.toBeInTheDocument()
    await userEvent.click(within(sheet).getByRole('button', { name: 'Adauga la Gustari' }))
    await screen.findByText('Adaugat la Gustari.')
    expect(calls(server, '/api/nutrition/diary', 'POST')[0]?.body).toMatchObject({
      mealType: 3,
      date: '2026-12-01',
    })
  }, 15_000)

  it('sends the meal changed in the sheet, not the card it was opened from', async () => {
    const server = newServer()
    mockApi(server)
    renderPage()

    const sheet = await openSheetFor('Mic dejun')
    await userEvent.click(within(mealChips(sheet).group).getByRole('button', { name: 'Cina' }))
    expect(mealChips(sheet).pressed).toEqual(['Cina'])
    await userEvent.type(within(sheet).getByLabelText('Cauta aliment'), 'egg')
    await userEvent.click(await within(sheet).findByRole('button', { name: 'Egg' }))
    const add = await within(sheet).findByRole('button', { name: 'Adauga la Cina' })
    await waitFor(() => expect(add).toBeEnabled())
    await userEvent.click(add)
    await screen.findByText('Adaugat la Cina.')
    expect(calls(server, '/api/nutrition/diary', 'POST')[0]?.body).toMatchObject({ mealType: 2 })
  }, 15_000)

  it('uses a dialog instead of a bottom sheet on wide screens', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(min-width: 768px)',
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      })),
    )
    mockApi(newServer())
    renderPage()

    const sheet = await openSheetFor('Cina')
    expect(sheet.closest('[data-slot="dialog-content"]') ?? sheet).toHaveAttribute(
      'data-slot',
      'dialog-content',
    )
  })
})
