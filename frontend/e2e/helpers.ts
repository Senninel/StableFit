import { expect, type Page, test } from '@playwright/test'

// The app calls the API through the Vite proxy (same-origin), so API calls from the tests and
// page.route patterns use the dev server's origin too. The proxy forwards to localhost:5225.
export const API = 'https://localhost:5173'
export const unique = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}`

export interface TestUser {
  username: string
  email: string
  password: string
}

/**
 * Sets the project's theme before every test and fails a test on unexpected console errors.
 * Expected: the browser logs failed requests (401 from /me on guest pages, the deliberate
 * wrong-password 401, the 404 "no profile yet", the 409 duplicate, aborted requests).
 * Anything else is a real error.
 */
let allowed: RegExp[] = []

/** Lets the current test log a console error it causes on purpose (e.g. a mocked 500). */
export function allowConsoleError(pattern: RegExp) {
  allowed.push(pattern)
}

export function installConsoleGuard() {
  let consoleErrors: string[] = []

  test.beforeEach(async ({ page }, testInfo) => {
    const theme = testInfo.project.metadata.theme as string
    await page.addInitScript((t) => localStorage.setItem('sf-theme', t), theme)
    consoleErrors = []
    allowed = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`))
  })

  test.afterEach(() => {
    const unexpected = consoleErrors.filter(
      (e) =>
        !/Failed to load resource: the server responded with a status of (401|404|409)/.test(e) &&
        !/net::ERR_FAILED|ERR_ABORTED/.test(e) &&
        !allowed.some((re) => re.test(e)),
    )
    expect(unexpected, unexpected.join('\n')).toEqual([])
  })
}

export async function shot(page: Page, name: string, { fullPage = true } = {}) {
  const project = test.info().project.name
  // 'disabled' fast-forwards CSS transitions, so a nav colour change is never caught halfway.
  await page.screenshot({
    path: `e2e/screenshots/${project}/${name}.png`,
    fullPage,
    animations: 'disabled',
  })
}

/** No horizontal scroll, and every visible button/link/input is at least 44×44px. */
export async function checkLayout(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow, 'horizontal scroll').toBeLessThanOrEqual(0)
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('button, a, input')]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ el: el.outerHTML.slice(0, 80), r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.height < 44 || r.width < 44)
      .map(({ el, r }) => `${el} ${r.width}x${r.height}`),
  )
  expect(small, 'touch targets under 44px').toEqual([])
}

/** Registers an account through the API, then drops the cookie so the browser starts anonymous. */
export async function createUser(page: Page): Promise<TestUser> {
  const name = unique()
  const user = { username: name, email: `${name}@exemplu.ro`, password: 'parola123' }
  const res = await page.request.post(`${API}/api/auth/register`, { data: user })
  expect(res.status()).toBe(201)
  await page.context().clearCookies()
  return user
}

/** Logs in through the API; the browser context shares the auth cookie. */
export async function signIn(page: Page, user: TestUser) {
  const res = await page.request.post(`${API}/api/auth/login`, {
    data: { email: user.email, password: user.password },
  })
  expect(res.status()).toBe(200)
}

/** Creates the fitness profile through the API in one POST (needs a signed-in context), so the user skips onboarding. */
export async function createProfile(page: Page, user: TestUser) {
  const res = await page.request.post(`${API}/api/user-profiles`, {
    data: {
      username: user.username,
      email: user.email,
      name: 'Ana Pop',
      goal: 1,
      biologicalSex: 1,
      ageYears: 28,
      heightCm: 168,
      weightKg: 61.5,
      dailyCalorieTarget: 2100,
      scheduleDays: [1, 3, 5],
      bio: 'Antrenez forta de trei ori pe saptamana.',
    },
  })
  expect(res.status()).toBe(201)
  expect(await res.json()).toMatchObject({ goal: 1, ageYears: 28, weightKg: 61.5 })
}

/** A signed-in user with a profile: lands on home, not onboarding. */
export async function createUserWithProfile(page: Page): Promise<TestUser> {
  const user = await createUser(page)
  await signIn(page, user)
  await createProfile(page, user)
  return user
}
