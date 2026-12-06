import { expect, type Locator, type Page, test } from '@playwright/test'

import {
  allowConsoleError,
  API,
  checkLayout,
  createUser,
  createUserWithProfile,
  installConsoleGuard,
  shot,
  signIn,
} from './helpers.ts'

installConsoleGuard()

/** The element sits fully between the sticky header and the sticky save bar / tab bar. */
async function expectClearOfBars(page: Page, target: Locator) {
  await expect(async () => {
    const box = await target.boundingBox()
    const header = await page.locator('header').first().boundingBox()
    const save = await page.getByRole('button', { name: 'Salveaza profilul' }).boundingBox()
    expect(box && header && save).toBeTruthy()
    if (!box || !header || !save) return
    expect(box.y).toBeGreaterThanOrEqual(header.y + header.height)
    expect(box.y + box.height).toBeLessThanOrEqual(save.y)
  }).toPass({ timeout: 3000 })
}

async function getMyProfile(page: Page) {
  const res = await page.request.get(`${API}/api/user-profiles/me`)
  expect(res.status()).toBe(200)
  return (await res.json()) as Record<string, unknown>
}

test('onboarding: steps by topic, errors, back keeps answers, then home', async ({ page }) => {
  const user = await createUser(page)
  await signIn(page, user)

  // Any signed-in page sends a user without a profile to onboarding.
  await page.goto('/profile')
  await expect(page).toHaveURL(/\/onboarding$/)
  await expect(page.getByText('Pas 1 din 4')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Care este obiectivul tau?' })).toBeVisible()
  await checkLayout(page)
  await shot(page, 'onboarding-1-goal')

  const next = page.getByRole('button', { name: 'Continua' })
  await next.click()
  await expect(page.getByText('Alege un obiectiv.')).toBeVisible()
  await expect(page.getByText('Pas 1 din 4')).toBeVisible()
  await shot(page, 'onboarding-1-error')

  await page.getByRole('button', { name: /Masa musculara/ }).click()
  await expect(page.getByRole('button', { name: /Masa musculara/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await next.click()

  // Step 2: body data. Continue with nothing filled shows the summary and focuses the first field.
  await expect(page.getByText('Pas 2 din 4')).toBeVisible()
  await next.click()
  await expect(page.getByText('Corecteaza campurile de mai jos:')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Barbat' })).toBeFocused()
  await checkLayout(page)
  await shot(page, 'onboarding-2-errors')

  await page.getByRole('button', { name: 'Barbat' }).click()
  await page.getByLabel('Varsta (ani)').fill('25')
  await page.getByLabel('Inaltime (cm)').fill('180')
  await page.getByLabel('Greutate (kg)').fill('300,5x')
  await page.getByLabel('Greutate (kg)').blur()
  await expect(page.getByText(/Introdu o greutate/)).toBeVisible()
  await page.getByLabel('Greutate (kg)').fill('75,5')
  await expect(page.getByText(/Introdu o greutate/)).toBeHidden()
  await shot(page, 'onboarding-2-filled')
  await next.click()

  // Step 3: schedule (optional).
  await expect(page.getByText('Pas 3 din 4')).toBeVisible()
  for (const day of ['Luni', 'Miercuri', 'Vineri']) {
    await page.getByRole('button', { name: day }).click()
  }
  await checkLayout(page)
  await shot(page, 'onboarding-3-schedule')

  // Back keeps every answer.
  await page.getByRole('button', { name: 'Inapoi' }).click()
  await expect(page.getByText('Pas 2 din 4')).toBeVisible()
  await expect(page.getByLabel('Varsta (ani)')).toHaveValue('25')
  await expect(page.getByLabel('Greutate (kg)')).toHaveValue('75,5')
  await expect(page.getByRole('button', { name: 'Barbat' })).toHaveAttribute('aria-pressed', 'true')
  await next.click()
  await expect(page.getByRole('button', { name: 'Miercuri' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await next.click()

  // Step 4: name (prefilled with the username) and calorie target with the estimate.
  await expect(page.getByText('Pas 4 din 4')).toBeVisible()
  await expect(page.getByLabel('Numele afisat')).toHaveValue(user.username)
  await page.getByLabel('Numele afisat').fill('Andrei Ionescu')
  // Mifflin-St Jeor, male, 75.5 kg, 180 cm, 25 y: (755 + 1125 - 125 + 5) × 1.55 = 2728
  await expect(
    page.getByText('Estimare pentru activitate moderata: 2.728 kcal pe zi.'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Foloseste estimarea' }).click()
  await expect(page.getByLabel('Tinta calorica zilnica (kcal)')).toHaveValue('2728')
  await checkLayout(page)
  await shot(page, 'onboarding-4-last')

  // Hold the single POST so the busy state is visible; no PUT may follow it.
  let puts = 0
  await page.route(`${API}/api/user-profiles`, async (route) => {
    if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 1200))
    await route.continue()
  })
  await page.route(`${API}/api/user-profiles/me`, async (route) => {
    if (route.request().method() === 'PUT') puts += 1
    await route.continue()
  })
  await page.getByRole('button', { name: 'Creeaza profilul' }).click()
  await expect(page.getByRole('button', { name: /Se creeaza profilul/ })).toHaveAttribute(
    'aria-busy',
    'true',
  )
  await shot(page, 'onboarding-5-busy')

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText('Profil creat. Spor la antrenament!')).toBeVisible()
  await page.unroute(`${API}/api/user-profiles`)
  await page.unroute(`${API}/api/user-profiles/me`)
  expect(puts).toBe(0)

  const saved = await getMyProfile(page)
  expect(saved).toMatchObject({
    name: 'Andrei Ionescu',
    goal: 1,
    biologicalSex: 0,
    ageYears: 25,
    heightCm: 180,
    weightKg: 75.5,
    dailyCalorieTarget: 2728,
    scheduleDays: [1, 3, 5],
  })

  // Users with a profile never see onboarding again.
  await page.goto('/onboarding')
  await expect(page).toHaveURL(/\/$/)
})

test('onboarding: a failed save keeps the answers and the retry creates one profile', async ({
  page,
}) => {
  const user = await createUser(page)
  await signIn(page, user)
  await page.goto('/onboarding')

  await page.getByRole('button', { name: /Slabire/ }).click()
  await page.getByRole('button', { name: 'Continua' }).click()
  await page.getByRole('button', { name: 'Femeie' }).click()
  await page.getByLabel('Varsta (ani)').fill('31')
  await page.getByLabel('Inaltime (cm)').fill('165')
  await page.getByLabel('Greutate (kg)').fill('64')
  await page.getByRole('button', { name: 'Continua' }).click()
  await page.getByRole('button', { name: 'Continua' }).click()

  // The first POST fails; one POST creates the whole profile, so the retry is the same POST.
  allowConsoleError(/status of 500/)
  let posts = 0
  let puts = 0
  await page.route(`${API}/api/user-profiles`, async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    posts += 1
    if (posts === 1) return route.fulfill({ status: 500, body: '' })
    return route.continue()
  })
  await page.route(`${API}/api/user-profiles/me`, async (route) => {
    if (route.request().method() === 'PUT') puts += 1
    await route.continue()
  })

  await page.getByRole('button', { name: 'Creeaza profilul' }).click()
  await expect(page.getByText('Nu am putut salva profilul. Incearca din nou.')).toBeVisible()
  await expect(page.getByText('Pas 4 din 4')).toBeVisible()
  await checkLayout(page)
  await shot(page, 'onboarding-6-save-error')

  await page.getByRole('button', { name: 'Creeaza profilul' }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(posts).toBe(2)
  expect(puts).toBe(0)
  expect(await getMyProfile(page)).toMatchObject({
    goal: 0,
    biologicalSex: 1,
    ageYears: 31,
    heightCm: 165,
    weightKg: 64,
  })
})

test('profile: loads saved data, validates, saves, clears the gym with undo', async ({ page }) => {
  await createUserWithProfile(page)
  const gym = {
    name: 'Sala Atletic',
    address: 'Strada Lunga 10, Brasov',
    latitude: 45.65,
    longitude: 25.6,
  }
  const put = await page.request.put(`${API}/api/user-profiles/me/preferred-gym`, { data: gym })
  expect(put.status()).toBe(204)

  // Loading skeleton while GET /me is held.
  await page.route(`${API}/api/user-profiles/me`, async (route) => {
    await new Promise((r) => setTimeout(r, 1500))
    await route.continue()
  })
  await page.goto('/profile')
  await expect(page.locator('[aria-busy="true"]').first()).toBeVisible()
  await shot(page, 'profile-1-loading')
  await expect(page.getByRole('heading', { name: 'Profil', exact: true })).toBeVisible()
  await page.unroute(`${API}/api/user-profiles/me`)

  await expect(page.getByLabel('Varsta (ani)')).toHaveValue('28')
  await expect(page.getByLabel('Greutate (kg)')).toHaveValue('61,5')
  await expect(page.getByRole('button', { name: /Masa musculara/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('button', { name: 'Vineri' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText(gym.name)).toBeVisible()
  await checkLayout(page)
  await shot(page, 'profile-2-loaded')

  // A saved value cannot be emptied (the API would silently keep it).
  await page.getByLabel('Varsta (ani)').fill('')
  await page.getByLabel('Greutate (kg)').fill('15')
  await page.getByRole('button', { name: 'Salveaza profilul' }).click()
  await expect(page.getByText('Corecteaza campurile de mai jos:')).toBeVisible()
  await expect(page.getByLabel('Varsta (ani)')).toBeFocused()
  await expectClearOfBars(page, page.getByLabel('Varsta (ani)'))
  await checkLayout(page)
  await shot(page, 'profile-3-errors', { fullPage: false })

  // A summary link focuses its field, also clear of the bars.
  await page.getByRole('link', { name: 'Introdu o greutate intre 20 si 500 kg.' }).click()
  await expect(page.getByLabel('Greutate (kg)')).toBeFocused()
  await expectClearOfBars(page, page.getByLabel('Greutate (kg)'))

  await page.getByLabel('Varsta (ani)').fill('29')
  await page.getByLabel('Greutate (kg)').fill('62')
  await page.getByRole('button', { name: 'Sambata' }).click()
  await page.getByLabel('Despre tine (optional)').fill('Caut partener pentru sala, dimineata.')
  await page.getByRole('button', { name: 'Salveaza profilul' }).click()
  await expect(page.getByText('Profil salvat.')).toBeVisible()
  // Toast text uses text-sm (14px), not sonner's default 13px.
  await expect(page.locator('[data-sonner-toast]').first()).toHaveCSS('font-size', '14px')
  await expect(page.getByText('Profil salvat.')).toHaveCSS('font-size', '14px')
  await shot(page, 'profile-4-saved')
  expect(await getMyProfile(page)).toMatchObject({
    ageYears: 29,
    weightKg: 62,
    scheduleDays: [1, 3, 5, 6],
    bio: 'Caut partener pentru sala, dimineata.',
  })

  // Clear the preferred gym at once, then undo from the toast.
  await page.getByRole('button', { name: 'Sterge' }).click()
  await expect(page.getByText('Sala preferata a fost stearsa.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Alege o sala' })).toBeVisible()
  await checkLayout(page)
  await shot(page, 'profile-5-gym-cleared')
  expect((await getMyProfile(page)).preferredGymName).toBeNull()

  await page.getByRole('button', { name: 'Anuleaza' }).click()
  await expect(page.getByText('Sala preferata a fost pusa inapoi.')).toBeVisible()
  await expect(page.getByText(gym.name)).toBeVisible()
  expect(await getMyProfile(page)).toMatchObject({ preferredGymName: gym.name })

  await page.getByRole('link', { name: 'Schimba sala' }).click()
  await expect(page).toHaveURL(/\/sala-mea$/)
})

test('profile: error state when the profile cannot load', async ({ page }) => {
  await createUserWithProfile(page)
  await page.route(`${API}/api/user-profiles/me`, (route) => route.abort('failed'))
  await page.goto('/profile')
  await expect(page.getByText('Nu am putut incarca profilul')).toBeVisible({ timeout: 15_000 })
  await checkLayout(page)
  await shot(page, 'profile-6-error')
})

test('login without a profile lands on onboarding', async ({ page }) => {
  const user = await createUser(page)
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Parola', { exact: true }).fill(user.password)
  await page.getByRole('button', { name: 'Intra in cont' }).click()
  await expect(page).toHaveURL(/\/onboarding$/)
  await expect(page.getByText('Pas 1 din 4')).toBeVisible()
})
