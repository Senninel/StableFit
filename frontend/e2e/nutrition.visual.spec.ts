import { expect, type Page, type Request, test } from '@playwright/test'

import {
  allowConsoleError,
  API,
  checkLayout,
  createUserWithProfile,
  installConsoleGuard,
  shot,
} from './helpers.ts'

installConsoleGuard()

// Romania's time zone: the page must ask for the local date, never the UTC one.
test.use({ timezoneId: 'Europe/Bucharest' })

// Spoonacular is NEVER called: its free key has a small daily quota. Search and food values
// are answered from these fixtures; adding, listing and deleting entries use the real API.
const SEARCH = `${API}/api/nutrition/search*`
const FOOD = `${API}/api/nutrition/food/**`
const DIARY = `${API}/api/nutrition/diary?*`

const RESULTS = [
  { spoonacularId: 1123, name: 'egg', imageUrl: null },
  { spoonacularId: 1124, name: 'egg white', imageUrl: null },
  { spoonacularId: 1125, name: 'egg yolk', imageUrl: null },
]

/** Spoonacular's values for an egg, per gram. */
const EGG_PER_GRAM = { calories: 1.43, protein: 0.126, carbs: 0.0072, fat: 0.095 }

function eggFor(grams: number) {
  const r = (n: number) => Math.round(n * 100) / 100
  return {
    name: 'egg',
    calories: r(EGG_PER_GRAM.calories * grams),
    proteinGrams: r(EGG_PER_GRAM.protein * grams),
    carbGrams: r(EGG_PER_GRAM.carbs * grams),
    fatGrams: r(EGG_PER_GRAM.fat * grams),
  }
}

/**
 * Registered before every test: any search/food call a test did not mock is aborted (so a
 * forgotten mock can never spend the real quota) and recorded, and afterEach fails the test.
 * Routes added later take precedence, so the tests' own mocks answer first.
 */
let unmocked: string[] = []

test.beforeEach(async ({ page }) => {
  unmocked = []
  for (const pattern of [SEARCH, FOOD]) {
    await page.route(pattern, async (route) => {
      unmocked.push(route.request().url())
      await route.abort()
    })
  }
  await page.route('https://spoonacular.com/**', (route) => route.abort())
})

test.afterEach(() => {
  expect(unmocked, 'unmocked Spoonacular calls').toEqual([])
})

/** Mocks search and food values; returns the distinct URLs asked for (StrictMode doubles hits). */
async function mockSpoonacular(page: Page) {
  const searches = new Set<string>()
  const foods = new Set<string>()
  await page.route(SEARCH, async (route) => {
    const url = new URL(route.request().url())
    const query = url.searchParams.get('query') ?? ''
    searches.add(query)
    await route.fulfill({ json: query.startsWith('egg') ? RESULTS : [] })
  })
  await page.route(FOOD, async (route) => {
    const url = new URL(route.request().url())
    const grams = Number(url.searchParams.get('grams'))
    foods.add(`${url.pathname}?grams=${grams}`)
    await new Promise((r) => setTimeout(r, 300))
    await route.fulfill({ json: eggFor(grams) })
  })
  return { searches, foods }
}

/** Fixes the page's clock (timers keep running, so debounces still fire). */
async function setLocalTime(page: Page, isoWithOffset: string) {
  await page.clock.setFixedTime(new Date(isoWithOffset))
}

const diaryDate = (request: Request) => new URL(request.url()).searchParams.get('date')
const plain = (s: string | null) => (s ?? '').replace(/\s/g, ' ')

test('nutrition: empty day, add food from search, delete with undo', async ({ page }) => {
  await createUserWithProfile(page)
  await setLocalTime(page, '2026-12-06T09:15:00+02:00')
  const { searches, foods } = await mockSpoonacular(page)

  const firstDiary = page.waitForRequest(DIARY)
  await page.goto('/nutrition')
  expect(diaryDate(await firstDiary)).toBe('2026-12-06')

  await expect(page.getByRole('heading', { name: 'Nutritie', exact: true })).toBeVisible()
  const day = page.getByRole('navigation', { name: 'Alege ziua' })
  await expect(day).toContainText('Azi')
  await expect(day).toContainText('duminica, 6 decembrie')
  await expect(page.getByText('Nimic notat in aceasta zi')).toBeVisible()
  const summary = page.getByRole('region', { name: 'Rezumatul zilei' })
  await expect(summary).toContainText('Mai ai 2.100 kcal')
  await checkLayout(page)
  await shot(page, 'nutrition-1-empty')

  // 09:15 → the shortcut opens breakfast.
  await page.getByRole('button', { name: 'Adauga primul aliment' }).click()
  const sheet = page.getByRole('dialog', { name: 'Adauga aliment' })
  await expect(sheet).toBeVisible()
  const meals = sheet.getByRole('group', { name: 'Masa' })
  await expect(meals.getByRole('button', { name: 'Mic dejun' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const search = sheet.getByLabel('Cauta aliment')
  await search.fill('e')
  await expect(sheet.getByText('Scrie cel putin 2 litere')).toBeVisible()
  await search.pressSequentially('gg', { delay: 50 })
  await expect(sheet.getByRole('button', { name: 'Egg', exact: true })).toBeVisible()
  // Debounced: one search for the final text, none for "e" or "eg".
  expect([...searches]).toEqual(['egg'])
  await checkLayout(page)
  await shot(page, 'nutrition-2-search', { fullPage: false })

  await sheet.getByRole('button', { name: 'Egg', exact: true }).click()
  const values = sheet.getByRole('region', { name: 'Valori nutritionale' })
  await expect(values).toContainText('143 kcal')
  await sheet.getByLabel('Cantitate (g)').fill('150')
  await expect(values).toContainText('215 kcal')
  await expect(values).toContainText('18,9 g')
  expect([...foods]).toEqual([
    '/api/nutrition/food/1123?grams=100',
    '/api/nutrition/food/1123?grams=150',
  ])
  await shot(page, 'nutrition-3-amount', { fullPage: false })

  const post = page.waitForRequest(
    (r) => r.url().endsWith('/api/nutrition/diary') && r.method() === 'POST',
  )
  await sheet.getByRole('button', { name: 'Adauga la Mic dejun' }).click()
  expect((await post).postDataJSON()).toEqual({
    mealType: 0,
    foodName: 'egg',
    calories: 214.5,
    proteinGrams: 18.9,
    carbGrams: 1.08,
    fatGrams: 14.25,
    servingDescription: '150 g',
    date: '2026-12-06',
  })
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Adaugat la Mic dejun.')).toBeVisible()
  const breakfast = page.getByRole('region', { name: 'Mic dejun' })
  await expect(breakfast).toContainText('Egg')
  await expect(breakfast).toContainText('150 g')
  expect(plain(await summary.textContent())).toContain('Mai ai 1.886 kcal')
  await checkLayout(page)
  await shot(page, 'nutrition-4-added')

  // Delete at once, undo from the toast.
  await breakfast.getByRole('button', { name: 'Sterge Egg' }).click()
  await expect(breakfast).toContainText('Nimic adaugat inca.')
  await expect(page.getByText('Aliment sters.')).toBeVisible()
  await shot(page, 'nutrition-5-deleted', { fullPage: false })
  await page.getByRole('button', { name: 'Anuleaza' }).click()
  await expect(page.getByText('Am pus inapoi alimentul.')).toBeVisible()
  await expect(breakfast).toContainText('Egg')
  const diary = await page.request.get(`${API}/api/nutrition/diary?date=2026-12-06`)
  expect(((await diary.json()) as unknown[]).length).toBe(1)
})

test('nutrition: after midnight the local date is used; day navigation', async ({ page }) => {
  await createUserWithProfile(page)
  // 00:30 in Bucharest is still 5 December in UTC.
  await setLocalTime(page, '2026-12-06T00:30:00+02:00')
  const dates: Array<string | null> = []
  page.on('request', (r) => {
    if (r.url().includes('/api/nutrition/diary?')) dates.push(diaryDate(r))
  })

  await page.goto('/nutrition')
  const day = page.getByRole('navigation', { name: 'Alege ziua' })
  await expect(day).toContainText('Azi')
  expect(dates[0]).toBe('2026-12-06')

  await page.getByRole('button', { name: 'Ziua anterioara' }).click()
  await expect(day).toContainText('Ieri')
  await expect(day).toContainText('sambata, 5 decembrie')
  await expect(page).toHaveURL(/\/nutrition\?date=2026-12-05$/)
  expect(dates).toContain('2026-12-05')
  await checkLayout(page)
  await shot(page, 'nutrition-6-yesterday')

  // No "Azi" button: the title already says Azi/Ieri. › goes back to today and stops there.
  await expect(page.getByRole('button', { name: 'Azi' })).toHaveCount(0)
  const next = page.getByRole('button', { name: 'Ziua urmatoare' })
  await next.click()
  await expect(day).toContainText('duminica, 6 decembrie')
  await expect(page).toHaveURL(/\/nutrition$/)
  await expect(next).toHaveAttribute('aria-disabled', 'true')

  // The title opens the native date picker; it cannot go past today.
  const picker = page.getByLabel(/^Alege data din calendar/)
  await expect(picker).toHaveAttribute('max', '2026-12-06')
  await picker.fill('2026-11-20')
  await expect(page).toHaveURL(/\/nutrition\?date=2026-11-20$/)
  await expect(day).toContainText('vineri, 20 noiembrie')
  await expect.poll(() => dates).toContain('2026-11-20')

  // A future day in the URL falls back to today.
  await page.goto('/nutrition?date=2026-12-24')
  await expect(day).toContainText('Azi')
  expect(dates).not.toContain('2026-12-24')
})

test('nutrition: search states (no results, daily limit, server error)', async ({ page }) => {
  await createUserWithProfile(page)
  allowConsoleError(/status of 503/)
  let failures = 0
  await page.route(SEARCH, async (route) => {
    const query = new URL(route.request().url()).searchParams.get('query')
    if (query === 'quota') {
      await route.fulfill({
        status: 503,
        contentType: 'application/problem+json',
        json: { status: 503, title: 'QUOTA_EXCEEDED', detail: 'quota' },
      })
    } else if (query === 'boom' && failures++ === 0) {
      await route.fulfill({
        status: 503,
        contentType: 'application/problem+json',
        json: { status: 503, title: 'SERVICE_UNAVAILABLE' },
      })
    } else if (query === 'boom') {
      await route.fulfill({ json: RESULTS })
    } else {
      await route.fulfill({ json: [] })
    }
  })

  await page.goto('/nutrition')
  await page
    .getByRole('region', { name: 'Gustari' })
    .getByRole('button', { name: /Adauga aliment/ })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Adauga aliment' })
  const search = sheet.getByLabel('Cauta aliment')

  await search.fill('zzz')
  await expect(sheet.getByText('Niciun aliment gasit')).toBeVisible()
  await shot(page, 'nutrition-7-no-results', { fullPage: false })

  await search.fill('quota')
  await expect(sheet.getByText('Limita zilnica atinsa')).toBeVisible()
  await expect(sheet.getByText(/Incearca din nou maine/)).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Reincearca' })).toBeHidden()
  await shot(page, 'nutrition-8-quota', { fullPage: false })

  await search.fill('boom')
  await expect(
    sheet.getByText('Baza de alimente nu raspunde acum. Reincearca peste un minut.'),
  ).toBeVisible()
  await shot(page, 'nutrition-9-search-error', { fullPage: false })
  await sheet.getByRole('button', { name: 'Reincearca' }).click()
  await expect(sheet.getByRole('button', { name: 'Egg', exact: true })).toBeVisible()
})

test('nutrition: loading, diary error with retry, no calorie target', async ({ page }) => {
  await createUserWithProfile(page)
  allowConsoleError(/status of 500/)
  // The profile without a daily target (the real one has 2100).
  await page.route(`${API}/api/user-profiles/me`, async (route) => {
    const response = await route.fetch()
    const profile = (await response.json()) as Record<string, unknown>
    await route.fulfill({ response, json: { ...profile, dailyCalorieTarget: null } })
  })
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => (release = resolve))
  let fail = true
  await page.route(DIARY, async (route) => {
    await gate
    if (fail)
      await route.fulfill({ status: 500, json: { status: 500, title: 'Internal Server Error' } })
    else await route.continue()
  })

  await page.goto('/nutrition')
  await expect(page.getByLabel('Se incarca jurnalul')).toBeVisible()
  await shot(page, 'nutrition-10-loading')
  release()

  await expect(page.getByText('Jurnalul nu s-a incarcat')).toBeVisible()
  await checkLayout(page)
  await shot(page, 'nutrition-11-error')
  fail = false
  await page.getByRole('button', { name: 'Reincearca' }).click()
  await expect(
    page.getByText('Nu ai setat o tinta zilnica de calorii.', { exact: false }),
  ).toBeVisible()
  await checkLayout(page)
  await shot(page, 'nutrition-12-no-target')
  await page.getByRole('link', { name: 'Seteaza tinta in profil' }).click()
  await expect(page).toHaveURL(/\/profile$/)
})

const DAY = [
  {
    id: 'a',
    mealType: 0,
    foodName: 'rolled oats',
    calories: 303.6,
    proteinGrams: 10.5,
    carbGrams: 54.2,
    fatGrams: 5.2,
    servingDescription: '80 g',
    date: '2026-12-06',
  },
  {
    id: 'b',
    mealType: 0,
    foodName: 'banana',
    calories: 106.8,
    proteinGrams: 1.3,
    carbGrams: 27.4,
    fatGrams: 0.4,
    servingDescription: '1 banana medie',
    date: '2026-12-06',
  },
  {
    id: 'c',
    mealType: 1,
    foodName: 'chicken breast, skinless, boneless, grilled with a very long name',
    calories: 330,
    proteinGrams: 62,
    carbGrams: 0,
    fatGrams: 7.2,
    servingDescription: '200 g',
    date: '2026-12-06',
  },
  {
    id: 'd',
    mealType: 1,
    foodName: 'rice',
    calories: 390,
    proteinGrams: 8.1,
    carbGrams: 85.8,
    fatGrams: 0.9,
    servingDescription: '300 g',
    date: '2026-12-06',
  },
  {
    id: 'e',
    mealType: 3,
    foodName: 'greek yogurt',
    calories: 146,
    proteinGrams: 20,
    carbGrams: 7.8,
    fatGrams: 3.8,
    servingDescription: null,
    date: '2026-12-06',
  },
]

const SIZES = [
  { name: '360', width: 360, height: 740 },
  { name: '390', width: 390, height: 844 },
  { name: '768', width: 768, height: 1024 },
  { name: '1280', width: 1280, height: 800 },
]

test('nutrition: four screen sizes with a full day', async ({ page }, testInfo) => {
  // Runs once per theme (the mobile projects); each run walks through all four sizes.
  test.skip(
    !testInfo.project.name.startsWith('mobile'),
    'sizes are covered from the mobile projects',
  )
  await createUserWithProfile(page)
  await setLocalTime(page, '2026-12-06T13:00:00+02:00')
  await mockSpoonacular(page)
  await page.route(DIARY, (route) =>
    route.request().method() === 'GET' ? route.fulfill({ json: DAY }) : route.continue(),
  )

  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height })
    await page.goto('/nutrition')
    await expect(page.getByRole('region', { name: 'Pranz' })).toContainText('Rice')
    await expect(page.getByRole('region', { name: 'Rezumatul zilei' })).toContainText('1.276')
    await checkLayout(page)
    await shot(page, `nutrition-size-${size.name}-day`)

    await page
      .getByRole('region', { name: 'Cina' })
      .getByRole('button', { name: /Adauga aliment/ })
      .click()
    const sheet = page.getByRole('dialog', { name: 'Adauga aliment' })
    await sheet.getByLabel('Cauta aliment').fill('egg')
    await sheet.getByRole('button', { name: 'Egg', exact: true }).click()
    await expect(sheet.getByRole('region', { name: 'Valori nutritionale' })).toContainText(
      '143 kcal',
    )
    await checkLayout(page)
    await shot(page, `nutrition-size-${size.name}-sheet`, { fullPage: false })
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()
  }
})

test('nutrition: meal chips and Add stay visible with the keyboard open (390 px)', async ({
  page,
}, testInfo) => {
  test.skip(!testInfo.project.name.startsWith('mobile'), 'phone layout only')
  await createUserWithProfile(page)
  await mockSpoonacular(page)
  // Another day: nothing is preselected, so Add must ask for a meal.
  await page.goto('/nutrition?date=2026-12-01')
  await page.getByRole('button', { name: 'Adauga primul aliment' }).click()
  const sheet = page.getByRole('dialog', { name: 'Adauga aliment' })
  const meals = sheet.getByRole('group', { name: 'Masa' })
  await expect(meals.getByRole('button', { name: 'Mic dejun' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await sheet.getByLabel('Cauta aliment').fill('egg')
  await sheet.getByRole('button', { name: 'Egg', exact: true }).click()

  // An on-screen keyboard takes about 340 px of an 844 px phone: what is left is the viewport.
  const grams = sheet.getByLabel('Cantitate (g)')
  await grams.focus()
  await page.setViewportSize({ width: 390, height: 500 })
  await grams.fill('150')
  const add = sheet.getByRole('button', { name: 'Adauga aliment' })
  await expect(add).toBeEnabled()
  await expect(meals).toBeInViewport()
  await expect(add).toBeInViewport()
  // Fully visible and not under a sticky bar: the input sits between the chips and Add.
  await expect(grams).toBeInViewport({ ratio: 1 })
  const [chipsBox, gramsBox, addBox] = await Promise.all(
    [meals, grams, add].map((l) => l.boundingBox()),
  )
  expect(chipsBox && gramsBox && chipsBox.y + chipsBox.height <= gramsBox.y).toBe(true)
  expect(gramsBox && addBox && gramsBox.y + gramsBox.height <= addBox.y).toBe(true)
  // The four meal chips fit on one row.
  const chipTops = await meals
    .getByRole('button')
    .evaluateAll((chips) => new Set(chips.map((c) => c.getBoundingClientRect().top)).size)
  expect(chipTops).toBe(1)
  await checkLayout(page)
  await shot(page, 'nutrition-13-keyboard', { fullPage: false })

  await add.click()
  await expect(sheet.getByText('Alege masa la care adaugi alimentul.')).toBeVisible()
  await expect(meals.getByRole('button', { name: 'Mic dejun' })).toBeFocused()
  await shot(page, 'nutrition-14-no-meal', { fullPage: false })

  await meals.getByRole('button', { name: 'Cina' }).click()
  // Still one row with the selected chip's check mark.
  expect(
    await meals
      .getByRole('button')
      .evaluateAll((chips) => new Set(chips.map((c) => c.getBoundingClientRect().top)).size),
  ).toBe(1)
  const post = page.waitForRequest(
    (r) => r.url().endsWith('/api/nutrition/diary') && r.method() === 'POST',
  )
  await sheet.getByRole('button', { name: 'Adauga la Cina' }).click()
  expect((await post).postDataJSON()).toMatchObject({ mealType: 2, date: '2026-12-01' })
  await expect(page.getByRole('region', { name: 'Cina' })).toContainText('Egg')
})
