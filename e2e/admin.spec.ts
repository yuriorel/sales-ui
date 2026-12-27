import { expect, signIn, test, unique } from './fixtures'

test.beforeEach(async ({ page }) => {
  await signIn(page, 'admin', 'admin123')
  await page.getByRole('button', { name: 'Account', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Admin' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
})

test('creates, edits, restocks and deletes a product', async ({ page }) => {
  const stamp = unique()
  const name = `E2E Lamp ${stamp}`
  await page.getByRole('link', { name: 'Products' }).click()
  await page.getByRole('link', { name: 'New product' }).click()

  await page.getByLabel('Name').fill(name)
  await page.getByLabel('SKU').fill(`e2e-${stamp}`)
  await page.getByRole('combobox', { name: 'Category' }).click()
  await page.getByRole('option', { name: 'End-to-end tests' }).click()
  await page.getByLabel('Tags (comma separated)').fill('lamps, e2e')
  await page.getByLabel('Price').fill('24.50')
  await page.getByLabel('Description').fill('A desk lamp made by the end-to-end tests.')
  await page.getByLabel('Guide text').fill('# Lamp guide\n\n## Setup\n\nPlug it in.\n\n## Cleaning\n\nWipe it dry.')
  const created = page.waitForResponse((r) => r.url().endsWith('/api/v1/products') && r.request().method() === 'POST')
  await page.getByRole('button', { name: 'Create product' }).click()
  const { product } = await (await created).json()
  await expect(page.getByText('Product created')).toBeVisible()
  await expect(page).toHaveURL('/admin/products')

  // New products reach the cached list a minute later; search finds them at once.
  await page.getByRole('searchbox', { name: 'Search products' }).fill(name)
  await page.keyboard.press('Enter')
  const stock = page.getByRole('spinbutton', { name: `Stock of ${name}` })
  await stock.fill('3')
  await stock.press('Enter')
  await expect(page.getByText('Stock updated')).toBeVisible()

  await page.getByRole('link', { name: `Edit ${name}` }).click()
  await expect(page.getByLabel('SKU')).toHaveValue(`E2E-${stamp}`)
  await page.getByLabel('Price').fill('19.99')
  await page.getByLabel('Rating (0-5)').fill('4.2')
  await page.getByRole('button', { name: 'Save product' }).click()
  await expect(page.getByText('Product saved')).toBeVisible()

  await page.goto(`/products/${product.id}`)
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await expect(page.getByText('$19.99')).toBeVisible()
  await expect(page.getByText('Only 3 left')).toBeVisible()
  await page.getByRole('tab', { name: 'User guide' }).click()
  await expect(page.getByRole('navigation', { name: 'Guide contents' })).toHaveText(/Setup\s*Cleaning/)

  await page.goto(`/admin/products?q=${encodeURIComponent(name)}`)
  await page.getByRole('button', { name: `Delete ${name}` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Product deleted')).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(name) })).toHaveCount(0)
})

test('creates, edits and deletes a category', async ({ page }) => {
  const stamp = unique()
  await page.getByRole('link', { name: 'Categories' }).click()
  await page.getByRole('button', { name: 'New category' }).click()
  await page.getByLabel('Name').fill(`E2E ${stamp}`)
  await page.getByLabel('Slug (used in links)').fill(`E2E-${stamp}`)
  await page.getByRole('button', { name: 'Create category' }).click()
  await expect(page.getByText('Category created')).toBeVisible()
  await expect(page.getByRole('cell', { name: `e2e-${stamp}` })).toBeVisible()

  await page.getByRole('button', { name: `Edit E2E ${stamp}` }).click()
  await page.getByLabel('Name').fill(`E2E renamed ${stamp}`)
  await page.getByRole('button', { name: 'Save category' }).click()
  await expect(page.getByText('Category saved')).toBeVisible()
  await expect(page.getByRole('cell', { name: `E2E renamed ${stamp}`, exact: true })).toBeVisible()

  await page.getByRole('button', { name: `Delete E2E renamed ${stamp}` }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Category deleted')).toBeVisible()
  await expect(page.getByRole('cell', { name: `e2e-${stamp}` })).toHaveCount(0)
})
