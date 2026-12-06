import { expect, test } from '@playwright/test'

import { checkLayout, createUserWithProfile, installConsoleGuard, shot } from './helpers.ts'

installConsoleGuard()

test('navigation: tab bar on phones, sidebar on desktop, account menu, placeholders', async ({
  page,
}, testInfo) => {
  const mobile = testInfo.project.name.startsWith('mobile')
  const user = await createUserWithProfile(page)

  await page.goto('/')
  await expect(page.getByRole('heading', { name: `Salut, ${user.username}` })).toBeVisible()
  const nav = page
    .getByRole('navigation', { name: 'Navigare principala' })
    .filter({ visible: true })
  await expect(nav).toHaveCount(1)
  await expect(nav.getByRole('link')).toHaveCount(mobile ? 4 : 6)
  await expect(nav.getByRole('link', { name: 'Acasa' })).toHaveAttribute('aria-current', 'page')
  await checkLayout(page)
  await shot(page, 'nav-1-home')

  // Parteneri is still a placeholder (Nutritie is a real page now).
  await nav.getByRole('link', { name: 'Parteneri' }).click()
  await expect(page).toHaveURL(/\/partners$/)
  await expect(page.getByRole('heading', { name: 'In curand' })).toBeVisible()
  await expect(nav.getByRole('link', { name: 'Parteneri' })).toHaveAttribute('aria-current', 'page')
  await checkLayout(page)
  await shot(page, 'nav-2-coming-soon')

  if (mobile) {
    // The tab bar is fixed: the last content must still clear it when scrolled to the bottom.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    const lastButton = page.getByRole('link', { name: 'Inapoi la Acasa' })
    const buttonBox = await lastButton.boundingBox()
    const navBox = await nav.boundingBox()
    expect(buttonBox && navBox && buttonBox.y + buttonBox.height <= navBox.y).toBe(true)
  }

  await page.getByRole('button', { name: `Meniul contului, ${user.username}` }).click()
  await expect(page.getByRole('menu')).toHaveCSS('opacity', '1')
  await expect(page.getByRole('menu')).toHaveCSS('transform', 'none')
  await expect(page.getByRole('menuitem')).toHaveText(['Profil', 'Sala mea', 'Iesi din cont'])
  await shot(page, 'nav-3-account-menu')
  await page.getByRole('menuitem', { name: 'Sala mea' }).click()
  await expect(page).toHaveURL(/\/gyms$/)
  await expect(page.getByRole('heading', { name: 'Sala mea' })).toBeVisible()
})
