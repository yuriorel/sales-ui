import type { Page } from '@playwright/test'
import { expect, signIn, test } from './fixtures'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

async function expectNoSidewaysScroll(page: Page) {
  await page.waitForLoadState('networkidle')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(0)
}

test('the store fits a phone screen', async ({ page }) => {
  await page.goto('/')
  await expectNoSidewaysScroll(page)

  await page.getByRole('button', { name: 'Open menu' }).click()
  await page.getByRole('dialog', { name: 'Categories' }).getByRole('link', { name: 'Kitchen & Appliances' }).click()
  await expect(page.getByRole('heading', { name: 'Kitchen & Appliances' })).toBeVisible()
  await expectNoSidewaysScroll(page)

  await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByRole('dialog', { name: 'Filters' }).getByRole('checkbox', { name: 'blenders' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByText('2 products')).toBeVisible()

  await page.getByRole('link', { name: /Hand Blender/ }).click()
  await expect(page.getByRole('heading', { name: 'Hand Blender' })).toBeVisible()
  await expectNoSidewaysScroll(page)

  await page.getByRole('searchbox', { name: 'Search products' }).fill('blender')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('link', { name: /Boxed Blender/ })).toBeVisible()
  await expectNoSidewaysScroll(page)
})

test('account and admin pages fit a phone screen', async ({ page }) => {
  await signIn(page, 'admin', 'admin123')
  for (const path of ['/cart', '/orders', '/profile', '/admin', '/admin/products', '/admin/categories']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectNoSidewaysScroll(page)
  }
})
