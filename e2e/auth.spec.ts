import { expect, register, signIn, test } from './fixtures'

test('signs in with OAuth2 on the broker and signs out', async ({ page }) => {
  await page.goto('/products')
  await page.getByRole('link', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Sign in with OAuth2' }).click()

  await expect(page).toHaveURL(/^https:\/\/localhost:8443\//)
  await page.getByLabel('Username').fill('alice')
  await page.getByLabel('Password').fill('wonderland')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await expect(page).toHaveURL('/products')
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  await expect(page.getByRole('menu')).toContainText('alice')
  await page.getByRole('menuitem', { name: 'Sign out' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
})

test('signs in with a password and keeps customers out of the admin area', async ({ page }) => {
  await signIn(page, 'customer', 'customer123')
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  await expect(page.getByRole('menu')).toContainText('customer')
  await expect(page.getByRole('menuitem', { name: 'Admin' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.goto('/admin')
  await expect(page).toHaveURL('/')
})

test('registers a new user', async ({ page }) => {
  const username = await register(page)
  await page.goto('/profile')
  await expect(page.getByText(username, { exact: true })).toBeVisible()
  await expect(page.getByText(`${username}@example.com`)).toBeVisible()
})

test('sends signed-out visitors to sign in and back, and signs out', async ({ page }) => {
  await page.goto('/orders')
  await expect(page).toHaveURL('/login?returnTo=%2Forders')
  await page.getByLabel('Username').fill('customer')
  await page.getByLabel('Password').fill('customer123')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible()

  // Signing out from a page that needs a user sends no requests without credentials (no console errors).
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
})
