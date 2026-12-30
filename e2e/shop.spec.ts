import { expect, register, test } from './fixtures'

test('browses, fills the cart, checks out and sees the order confirmed', async ({ page }) => {
  // A new user, so the cart starts empty and no existing account changes.
  await register(page)
  await page.goto('/')

  await page.getByRole('navigation', { name: 'Categories' }).getByRole('link', { name: 'Kitchen & Appliances' }).click()
  await expect(page.getByRole('heading', { name: 'Kitchen & Appliances' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'blenders' }).click()
  await expect(page.getByText('2 products')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove blenders' })).toBeVisible()

  await page.getByRole('link', { name: /Hand Blender/ }).click()
  await expect(page.getByRole('heading', { name: 'Hand Blender' })).toBeVisible()
  await page.getByRole('tab', { name: 'User guide' }).click()
  const contents = page.getByRole('navigation', { name: 'Guide contents' })
  await contents.getByRole('link', { name: 'Overview' }).click()
  await expect(page).toHaveURL(/#guide-overview$/)

  await page.getByRole('button', { name: 'Add to cart' }).click()
  await page.getByRole('button', { name: 'View cart' }).click()
  await expect(page.getByRole('heading', { name: 'Cart' })).toBeVisible()
  await page.getByRole('button', { name: 'Increase quantity of Hand Blender' }).click()
  await expect(page.getByLabel('Quantity of Hand Blender', { exact: true })).toHaveText('2')
  await expect(page.getByRole('link', { name: 'Cart, 2 items' })).toBeVisible()

  await page.getByRole('link', { name: 'Checkout' }).click()
  await page.getByLabel('Address line 1').fill('1 E2E Street')
  await page.getByLabel('City').fill('Springfield')
  await page.getByLabel('Postal code').fill('62701')
  await page.getByLabel('Country code').fill('us')
  await expect(page.getByText('2 x Hand Blender')).toBeVisible()
  await page.getByRole('button', { name: 'Place order' }).click()

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/)
  await expect(page.getByText('Your order is confirmed.')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('US', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Cart', exact: true })).toBeVisible()

  await page.getByRole('link', { name: 'All orders' }).click()
  await expect(page.getByRole('row')).toHaveCount(2)
  await expect(page.getByRole('row').nth(1)).toContainText('Confirmed')
})
