import { expect, signIn, test } from './fixtures'

test('searches in each mode', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Search products' }).fill('blender')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Results for "blender"' })).toBeVisible()

  for (const mode of ['Hybrid', 'Keyword', 'Semantic']) {
    await page.getByRole('radio', { name: mode }).click()
    await expect(page.getByRole('radio', { name: mode })).toBeChecked()
    await expect(page.getByRole('link', { name: /Hand Blender/ })).toBeVisible()
    await expect(page.getByRole('link', { name: /Boxed Blender/ })).toBeVisible()
  }
  await expect(page).toHaveURL('/search?q=blender&mode=SEMANTIC')
})

test('asks the assistant a question', async ({ page }) => {
  await signIn(page, 'customer', 'customer123')
  await page.getByRole('button', { name: 'Ask AI' }).click()
  await page.getByRole('textbox', { name: 'Question' }).fill('How do I clean the hand blender?')
  await page.getByRole('button', { name: 'Ask', exact: true }).click()

  const dialog = page.getByRole('dialog', { name: 'Shopping assistant' })
  await expect(dialog.getByLabel('Answer')).not.toBeEmpty({ timeout: 60_000 })
  await expect(dialog.getByRole('link', { name: 'Hand Blender' }).first()).toBeVisible()
})

test('asks about one product', async ({ page }) => {
  await signIn(page, 'customer', 'customer123')
  await page.goto('/products/67')
  const ask = page.getByRole('region', { name: 'Ask about this product' })
  await ask.getByRole('textbox', { name: 'Question' }).fill('What is in the box?')
  await ask.getByRole('button', { name: 'Ask', exact: true }).click()
  await expect(ask.getByLabel('Answer')).not.toBeEmpty({ timeout: 60_000 })
})
