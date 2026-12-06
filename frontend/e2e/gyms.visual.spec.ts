import { expect, type Page, test } from '@playwright/test'

import {
  allowConsoleError,
  API,
  checkLayout,
  createUserWithProfile,
  installConsoleGuard,
  shot,
} from './helpers.ts'

installConsoleGuard()

const HERE = { latitude: 45.6427, longitude: 25.5887 }

// Overpass (OpenStreetMap) is never called: /api/gyms/nearby is answered from these fixtures,
// in "random" order to check the page sorts by distance. Setting a gym uses the real API.
const GYMS = [
  {
    name: 'World Class Brasov Coresi, sala de forta si cardio cu nume foarte lung',
    address: 'Strada Turnului 5, Brasov',
    latitude: 45.6712,
    longitude: 25.6142,
    openingHours: 'Mo-Fr 06:00-23:00; Sa-Su 08:00-21:00',
    website: 'worldclass.ro',
  },
  {
    name: 'Sala Atletic',
    address: 'Strada Lunga 10, Brasov',
    latitude: 45.6449,
    longitude: 25.5901,
    openingHours: null,
    website: 'https://atletic.example.ro',
  },
  {
    name: 'Fitness Centrul Civic',
    address: '',
    latitude: 45.6521,
    longitude: 25.6013,
    openingHours: 'Mo-Su 07:00-22:00',
    website: null,
  },
]

const NEARBY = `${API}/api/gyms/nearby*`

/** Grants geolocation for the dev origin and puts the browser at HERE. */
async function allowLocation(page: Page) {
  await page.context().grantPermissions(['geolocation'], { origin: API })
  await page.context().setGeolocation(HERE)
}

/** Counts calls to getCurrentPosition, to prove the page never asks on load. */
async function countLocationRequests(page: Page) {
  await page.addInitScript(() => {
    const geo = navigator.geolocation
    const original = geo.getCurrentPosition.bind(geo)
    ;(window as unknown as { __geoCalls: number }).__geoCalls = 0
    geo.getCurrentPosition = (...args) => {
      ;(window as unknown as { __geoCalls: number }).__geoCalls += 1
      original(...args)
    }
  })
  return () => page.evaluate(() => (window as unknown as { __geoCalls: number }).__geoCalls)
}

/** Makes every getCurrentPosition call fail with a GeolocationPositionError code. */
async function failLocation(page: Page, code: 1 | 2 | 3) {
  await page.addInitScript((c) => {
    navigator.geolocation.getCurrentPosition = (_ok, error) => {
      setTimeout(() => error?.({ code: c, message: '' } as GeolocationPositionError), 50)
    }
  }, code)
}

test('gyms: location on demand, sorted list, set with undo, profile shows the gym', async ({
  page,
}) => {
  await createUserWithProfile(page)
  await allowLocation(page)
  const locationRequests = await countLocationRequests(page)

  let nearbyRadius: string | null = null
  await page.route(NEARBY, async (route) => {
    nearbyRadius = new URL(route.request().url()).searchParams.get('radius')
    await new Promise((r) => setTimeout(r, 1200))
    await route.fulfill({ json: GYMS })
  })

  await page.goto('/gyms')
  await expect(page.getByRole('heading', { name: 'Sala mea', exact: true })).toBeVisible()
  await expect(page.getByText(/Nu ai ales inca o sala/)).toBeVisible()
  expect(await locationRequests()).toBe(0)
  await checkLayout(page)
  await shot(page, 'gyms-1-start')

  await page.getByRole('button', { name: 'Foloseste locatia mea' }).click()
  await expect(page.locator('[aria-busy="true"][aria-label="Se cauta salile"]')).toBeVisible()
  await expect(page.getByText(/poate dura pana la un minut/)).toBeVisible()
  await shot(page, 'gyms-2-loading')
  expect(await locationRequests()).toBe(1)

  await expect(page.getByText('3 sali gasite in 2 km')).toBeVisible()
  expect(nearbyRadius).toBe('2000')
  const names = page.getByRole('article').getByRole('heading')
  await expect(names).toHaveText([
    'Sala Atletic',
    'Fitness Centrul Civic',
    /World Class Brasov Coresi/,
  ])
  await expect(page.getByRole('article', { name: 'Sala Atletic' })).toContainText('270 m')
  await checkLayout(page)
  await shot(page, 'gyms-3-results')

  // Set a gym: marked at once, toast with undo.
  const atletic = page.getByRole('article', { name: 'Sala Atletic' })
  await atletic.getByRole('button', { name: 'Seteaza ca sala mea' }).click()
  await expect(atletic.getByText('Sala ta')).toBeVisible()
  await expect(page.getByText('Sala ta a fost schimbata.')).toBeVisible()
  const current = page.getByRole('region', { name: 'Sala ta acum' })
  await expect(current).toContainText('Sala Atletic')
  await expect(current).toContainText('Distanta: 270 m')
  await checkLayout(page)
  await shot(page, 'gyms-4-set')

  await page.getByRole('button', { name: 'Anuleaza' }).click()
  await expect(page.getByText('Nu mai ai o sala aleasa.')).toBeVisible()
  await expect(page.getByText(/Nu ai ales inca o sala/)).toBeVisible()
  const me = await page.request.get(`${API}/api/user-profiles/me`)
  expect((await me.json()) as Record<string, unknown>).toMatchObject({ preferredGymName: null })
  await shot(page, 'gyms-5-undone')

  // Set it again and check that Profil shows it too.
  await atletic.getByRole('button', { name: 'Seteaza ca sala mea' }).click()
  await expect(atletic.getByText('Sala ta')).toBeVisible()
  // Only one live "schimbata" toast. The first one may still be playing its exit animation
  // (sonner marks it data-removed="true"); its Anuleaza is ignored by the version check.
  await expect(
    page.locator('[data-sonner-toast][data-removed="false"]', {
      hasText: 'Sala ta a fost schimbata.',
    }),
  ).toHaveCount(1)
  // In-app navigation (no reload), so Profil reads the cache that was invalidated.
  await page.getByRole('button', { name: /^Meniul contului/ }).click()
  await page.getByRole('menuitem', { name: 'Profil' }).click()
  await expect(page.getByRole('region', { name: 'Sala mea' })).toContainText('Sala Atletic')
  await expect(page.getByRole('region', { name: 'Sala mea' })).toContainText('Strada Lunga 10')
})

test('gyms: radius stepper and empty state', async ({ page }) => {
  await createUserWithProfile(page)
  await allowLocation(page)
  const radii: string[] = []
  await page.route(NEARBY, async (route) => {
    const radius = new URL(route.request().url()).searchParams.get('radius') ?? ''
    radii.push(radius)
    await route.fulfill({ json: Number(radius) < 2000 ? [] : GYMS })
  })

  await page.goto('/gyms')
  const less = page.getByRole('button', { name: 'Scade raza' })
  await less.click()
  await less.click()
  await expect(page.getByRole('group', { name: 'Raza de cautare' })).toContainText('1 km')
  await page.getByRole('button', { name: 'Foloseste locatia mea' }).click()

  await expect(page.getByText('Nicio sala in 1 km')).toBeVisible()
  await checkLayout(page)
  await shot(page, 'gyms-6-empty')

  await page.getByRole('button', { name: 'Cauta in 2 km' }).click()
  await expect(page.getByText('3 sali gasite in 2 km')).toBeVisible()
  await expect(page.getByRole('group', { name: 'Raza de cautare' })).toContainText('2 km')
  // Distinct radii in order: dev StrictMode mounts twice, so TanStack Query aborts the first
  // request and repeats it (the abort reaches the route handler too).
  expect(radii.filter((r, i) => r !== radii[i - 1])).toEqual(['1000', '2000'])
})

test('gyms: every map server down (503) shows the error at once, retry works', async ({ page }) => {
  await createUserWithProfile(page)
  await allowLocation(page)
  allowConsoleError(/status of 503/)
  let calls = 0
  let fail = true
  await page.route(NEARBY, (route) => {
    calls += 1
    return fail
      ? route.fulfill({
          status: 503,
          contentType: 'application/problem+json',
          json: { status: 503, title: 'SERVICE_UNAVAILABLE', detail: 'Overpass is busy.' },
        })
      : route.fulfill({ json: GYMS })
  })

  await page.goto('/gyms')
  await page.getByRole('button', { name: 'Foloseste locatia mea' }).click()
  // No automatic retry after a 503: the API already tried every server.
  await expect(page.getByText('Nu am putut cauta salile')).toBeVisible()
  await expect(page.getByText(/aglomerat acum/)).toBeVisible()
  await checkLayout(page)
  await shot(page, 'gyms-7-error')

  fail = false
  await page.getByRole('button', { name: 'Reincearca' }).click()
  await expect(page.getByText('3 sali gasite in 2 km')).toBeVisible()
  // One failed search, one retry (dev StrictMode may repeat a request that it aborts).
  expect(calls).toBeGreaterThanOrEqual(2)
})

test('gyms: location denied', async ({ page }) => {
  await createUserWithProfile(page)
  await failLocation(page, 1)

  await page.goto('/gyms')
  await page.getByRole('button', { name: 'Foloseste locatia mea' }).click()
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Accesul la locatie este blocat')
  await expect(alert).toContainText('setarile browserului')
  await checkLayout(page)
  await shot(page, 'gyms-8-denied')
})

test('gyms: location timeout', async ({ page }) => {
  await createUserWithProfile(page)
  await failLocation(page, 3)
  await page.goto('/gyms')
  await page.getByRole('button', { name: 'Foloseste locatia mea' }).click()
  await expect(page.getByRole('alert')).toContainText('Locatia a durat prea mult')
  await expect(page.getByRole('alert').getByRole('button', { name: 'Reincearca' })).toBeVisible()
  await shot(page, 'gyms-9-timeout')
})
