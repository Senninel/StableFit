import { expect, test } from '@playwright/test'

import {
  API,
  checkLayout,
  createProfile,
  createUser,
  installConsoleGuard,
  shot,
  signIn,
  unique,
} from './helpers.ts'

installConsoleGuard()

test('login: empty, client errors, server error, busy', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Intra in cont' })).toBeVisible()
  await checkLayout(page)
  await shot(page, 'login-1-empty')

  await page.getByRole('button', { name: 'Intra in cont' }).click()
  await expect(page.getByText('Introdu adresa de email')).toBeVisible()
  await expect(page.getByLabel('Email', { exact: true })).toBeFocused()
  await shot(page, 'login-2-client-errors')

  await page.getByLabel('Email', { exact: true }).fill('nimeni@exemplu.ro')
  await page.getByLabel('Parola', { exact: true }).fill('gresit123')
  await page.getByRole('button', { name: 'Intra in cont' }).click()
  await expect(page.getByText('Email sau parola incorecta')).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
  await shot(page, 'login-3-wrong-credentials')

  // Busy state: hold the request so the spinner is visible.
  await page.route(`${API}/api/auth/login`, async (route) => {
    await new Promise((r) => setTimeout(r, 1500))
    await route.continue()
  })
  await page.getByRole('button', { name: 'Intra in cont' }).click()
  await expect(page.getByRole('button', { name: /Se verifica/ })).toHaveAttribute(
    'aria-busy',
    'true',
  )
  await shot(page, 'login-4-busy')
  await expect(page.getByText('Email sau parola incorecta')).toBeVisible()
})

test('register: empty, client errors, duplicate email (409)', async ({ page }) => {
  const existing = await createUser(page)

  await page.goto('/register')
  await expect(page.getByRole('heading', { name: 'Creeaza un cont' })).toBeVisible()
  await checkLayout(page)
  await shot(page, 'register-1-empty')

  await page.getByLabel('Nume de utilizator', { exact: true }).fill('ana pop')
  await page.getByLabel('Email', { exact: true }).fill('ana@')
  await page.getByLabel('Parola', { exact: true }).fill('PAROLA')
  await page.getByLabel('Confirma parola').fill('PAROLA1')
  await page.getByLabel('Confirma parola').blur()
  await expect(page.getByText(/fara spatii/)).toBeVisible()
  await expect(page.getByText('Parolele nu coincid')).toBeVisible()
  await expect(page.getByLabel('Confirma parola')).toHaveAttribute('aria-invalid', 'true')
  await checkLayout(page)
  await shot(page, 'register-2-client-errors')

  await page.getByLabel('Nume de utilizator', { exact: true }).fill(unique())
  await page.getByLabel('Email', { exact: true }).fill(existing.email)
  await page.getByLabel('Parola', { exact: true }).fill('parola123')
  // The confirmation was touched, so changing the password re-checks it (still different).
  await expect(page.getByText('Parolele nu coincid')).toBeVisible()
  await page.getByLabel('Confirma parola').fill('parola123')
  await expect(page.getByText('Parolele nu coincid')).toBeHidden()
  await page.getByRole('button', { name: 'Creeaza contul' }).click()
  await expect(page.getByText(/Exista deja un cont cu acest email/)).toBeVisible()
  await expect(page.getByLabel('Email', { exact: true })).toBeFocused()
  await shot(page, 'register-3-duplicate-email')
})

test('register success goes to onboarding; with a profile, home; logout returns to login', async ({
  page,
}) => {
  const name = unique()
  await page.goto('/register')
  await page.getByLabel('Nume de utilizator', { exact: true }).fill(name)
  await page.getByLabel('Email', { exact: true }).fill(`${name}@exemplu.ro`)
  await page.getByLabel('Parola', { exact: true }).fill('parola123')
  await page.getByLabel('Confirma parola').fill('parola123')
  await page.getByRole('button', { name: 'Creeaza contul' }).click()
  // A new account has no fitness profile yet.
  await expect(page).toHaveURL(/\/onboarding$/)
  await expect(page.getByText('Pas 1 din 4')).toBeVisible()
  await expect(page.getByText('Cont creat. Bine ai venit!')).toBeVisible()

  await createProfile(page, { username: name, email: `${name}@exemplu.ro`, password: 'parola123' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: `Salut, ${name}` })).toBeVisible()
  await checkLayout(page)
  await shot(page, 'home-1-after-register')

  // Logo in the app header goes home.
  await page.getByRole('link', { name: 'StableFit, pagina principala' }).click()
  await expect(page).toHaveURL(/\/$/)

  // Logout lives in the account menu now.
  await page.getByRole('button', { name: `Meniul contului, ${name}` }).click()
  await expect(page.getByRole('menuitem', { name: 'Iesi din cont' })).toBeVisible()
  // Wait for the open animation (fade + zoom) to finish before the screenshot.
  await expect(page.getByRole('menu')).toHaveCSS('opacity', '1')
  await expect(page.getByRole('menu')).toHaveCSS('transform', 'none')
  await checkLayout(page)
  await shot(page, 'home-5-user-menu')
  await page.getByRole('menuitem', { name: 'Iesi din cont' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByText('Te-ai deconectat.')).toBeVisible()
  await page.goto('/')
  await expect(page).toHaveURL(/\/login\?redirect=%2F$/)
})

test('logo on the auth pages links home (anonymous: back to login)', async ({ page }) => {
  await page.goto('/register')
  const logo = page.getByRole('link', { name: 'StableFit, pagina principala' })
  await logo.focus()
  await expect(logo).toBeFocused()
  await shot(page, 'register-4-logo-focus')
  await logo.click()
  await expect(page).toHaveURL(/\/login\?redirect=%2F$/)
})

test('login success (real cookie round trip) and guest redirect', async ({ page }) => {
  const user = await createUser(page)
  await signIn(page, user)
  await createProfile(page, user)
  await page.context().clearCookies()

  await page.goto('/')
  await expect(page).toHaveURL(/\/login\?redirect=%2F$/)
  await shot(page, 'redirect-anonymous-to-login')

  await page.getByLabel('Email', { exact: true }).fill(user.email)
  await page.getByLabel('Parola', { exact: true }).fill(user.password)
  await page.getByRole('button', { name: 'Intra in cont' }).click()
  await expect(page.getByRole('heading', { name: `Salut, ${user.username}` })).toBeVisible()
  await expect(page.getByText(user.email)).toBeVisible()
  const cookie = (await page.context().cookies(API)).find((c) => c.name === 'sf_access_token')
  expect(cookie?.httpOnly).toBe(true)
  await shot(page, 'home-2-after-login')

  // Signed-in users skip the guest pages.
  await page.goto('/login')
  await expect(page).toHaveURL(/\/$/)
})

test('home: loading skeleton and error state', async ({ page }) => {
  const user = await createUser(page)
  await signIn(page, user)
  await createProfile(page, user)

  await page.route(`${API}/api/auth/me`, async (route) => {
    await new Promise((r) => setTimeout(r, 2000))
    await route.continue()
  })
  await page.goto('/')
  await expect(page.locator('[aria-busy="true"]')).toBeVisible()
  await shot(page, 'home-3-loading')
  await expect(page.getByRole('heading', { name: `Salut, ${user.username}` })).toBeVisible()

  await page.unroute(`${API}/api/auth/me`)
  await page.route(`${API}/api/auth/me`, (route) => route.abort('failed'))
  await page.reload()
  await expect(page.getByText('Nu am putut verifica sesiunea')).toBeVisible({ timeout: 15_000 })
  await checkLayout(page)
  await shot(page, 'home-4-error')
})
