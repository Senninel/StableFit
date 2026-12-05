import { expect, type Page, test } from '@playwright/test'

export const API = 'http://localhost:5225'
export const unique = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e6)}`

export interface TestUser {
  username: string
  email: string
  password: string
}

/**
 * Sets the project's theme before every test and fails a test on unexpected console errors.
 * Expected: the browser logs failed requests (401 from /me on guest pages, the deliberate
 * wrong-password 401, the 409 duplicate, aborted requests). Anything else is a real error.
 */
export function installConsoleGuard() {
  let consoleErrors: string[] = []

  test.beforeEach(async ({ page }, testInfo) => {
    const theme = testInfo.project.metadata.theme as string
    await page.addInitScript((t) => localStorage.setItem('sf-theme', t), theme)
    consoleErrors = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`))
  })

  test.afterEach(() => {
    const unexpected = consoleErrors.filter(
      (e) =>
        !/Failed to load resource: the server responded with a status of (401|409)/.test(e) &&
        !/net::ERR_FAILED|ERR_ABORTED/.test(e),
    )
    expect(unexpected, unexpected.join('\n')).toEqual([])
  })
}

export async function shot(page: Page, name: string) {
  const project = test.info().project.name
  // 'disabled' fast-forwards CSS transitions, so a nav colour change is never caught halfway.
  await page.screenshot({
    path: `e2e/screenshots/${project}/${name}.png`,
    fullPage: true,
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
