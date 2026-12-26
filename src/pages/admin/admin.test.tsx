import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { startSession } from '@/features/auth/session'
import {
  admin,
  categories,
  categoriesHandler,
  guide,
  meHandler,
  product,
  productDetails,
  productHandlers,
  productsHandler,
  summary,
} from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { server } from '@/test/server'

const signInAsAdmin = () => {
  startSession({ kind: 'basic', credentials: 'Basic YWRtaW46YWRtaW4xMjM=' })
  server.use(meHandler(admin), categoriesHandler)
}

type Summary = ReturnType<typeof summary>

/// The product list and each listed product's details; `details` holds the current products by id, so a test can
/// change or remove one while the list keeps returning it, as the API's list cache does.
function catalogHandlers(items: Summary[], requests: URLSearchParams[] = [], totalPages = 1) {
  const details = new Map(items.map((i) => [i.id, i]))
  const handlers = [
    productsHandler(items, totalPages, requests),
    http.get('*/api/v1/products/:id', ({ params }) => {
      const item = details.get(Number(params.id))
      if (!item) return problem(404, 'Not found')
      const { stock, ...rest } = item
      return HttpResponse.json({ ...productDetails(stock), product: { ...product, ...rest, categoryId: 1 } })
    }),
  ]
  return { handlers, details }
}

const problem = (status: number, detail: string, errors?: { field: string; message: string }[]) =>
  HttpResponse.json({ status, title: status === 409 ? 'Conflict' : 'Bad Request', detail, errors }, { status })

describe('admin dashboard', () => {
  it('shows the category stats', async () => {
    signInAsAdmin()
    server.use(
      http.get('*/api/v1/admin/stats/categories', () =>
        HttpResponse.json([
          {
            categoryId: 1,
            slug: 'audio',
            name: 'Audio',
            productCount: 2,
            minPrice: 10,
            maxPrice: 59,
            avgPrice: 34.5,
            totalStock: 15,
            tags: ['audio', 'bluetooth'],
            summary: {},
          },
          {
            categoryId: 2,
            slug: 'fashion',
            name: 'Fashion',
            productCount: 3,
            minPrice: 5,
            maxPrice: 20,
            avgPrice: 12,
            totalStock: 30,
            tags: [],
            summary: {},
          },
        ]),
      ),
    )
    renderRoute('/admin')

    const card = (await screen.findByRole('link', { name: 'Audio' })).closest('li')!
    expect(within(card).getByText('$10.00 - $59.00')).toBeInTheDocument()
    expect(within(card).getByText('$34.50')).toBeInTheDocument()
    expect(within(card).getByText('audio, bluetooth')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Audio' })).toHaveAttribute('href', '/admin/products?category=audio')
    const totals = within(screen.getByText('Categories', { selector: 'dt' }).closest('dl')!)
    expect(totals.getByText('Products').nextSibling).toHaveTextContent('5')
    expect(totals.getByText('Units in stock').nextSibling).toHaveTextContent('45')
  })
})

describe('admin products', () => {
  it('lists products by name and filters by category in the URL', async () => {
    signInAsAdmin()
    const requests: URLSearchParams[] = []
    const catalog = catalogHandlers([summary(1, 'Aurora Speaker'), summary(2, 'Nova Headphones', 3)], requests, 2)
    server.use(...catalog.handlers)
    const router = renderRoute('/admin/products')

    const link = await screen.findByRole('link', { name: 'Nova Headphones' })
    expect(link).toHaveAttribute('href', '/admin/products/2')
    expect(screen.getByLabelText('Stock of Nova Headphones')).toHaveValue(3)
    expect(Object.fromEntries(requests.at(-1)!)).toEqual({ sort: 'NAME', page: '0', size: '20' })

    await userEvent.click(screen.getByRole('combobox', { name: 'Category' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Fashion' }))
    expect(router.state.location.search).toBe('?category=fashion')
    await waitFor(() => expect(requests.at(-1)!.get('category')).toBe('fashion'))
  })

  it('searches by keyword and shows the hits with their stock', async () => {
    signInAsAdmin()
    const searches: URLSearchParams[] = []
    server.use(
      ...productHandlers(4),
      productsHandler(),
      http.get('*/api/v1/search', ({ request }) => {
        searches.push(new URL(request.url).searchParams)
        return HttpResponse.json({
          query: 'aurora',
          mode: 'FULLTEXT',
          hits: [{ productId: 7, name: 'Aurora Speaker', brand: 'Aurora', price: 59, currency: 'USD', score: 1 }],
        })
      }),
    )
    const router = renderRoute('/admin/products')

    await userEvent.type(await screen.findByRole('searchbox', { name: 'Search products' }), 'aurora{Enter}')
    expect(router.state.location.search).toBe('?q=aurora')
    expect(await screen.findByLabelText('Stock of Aurora Speaker')).toHaveValue(4)
    expect(screen.queryByRole('link', { name: 'Nova Headphones' })).not.toBeInTheDocument()
    expect(searches.at(-1)!.get('mode')).toBe('FULLTEXT')
  })

  it('updates the stock in place', async () => {
    signInAsAdmin()
    const bodies: unknown[] = []
    const catalog = catalogHandlers([summary(1, 'Aurora Speaker'), summary(2, 'Nova Headphones', 3)])
    server.use(
      ...catalog.handlers,
      http.put('*/api/v1/products/2/inventory', async ({ request }) => {
        bodies.push(await request.json())
        catalog.details.set(2, summary(2, 'Nova Headphones', 25))
        return HttpResponse.json({ productId: 2, quantity: 25, updatedAt: '2026-01-01T00:00:00Z' })
      }),
    )
    renderRoute('/admin/products')

    const stock = await screen.findByLabelText('Stock of Nova Headphones')
    await userEvent.clear(stock)
    await userEvent.type(stock, '25{Enter}')
    // Leaving the field right after Enter does not save again.
    await userEvent.tab()
    expect(await screen.findByText('Stock updated')).toBeInTheDocument()
    expect(bodies).toEqual([{ quantity: 25 }])
    await waitFor(() => expect(screen.getByLabelText('Stock of Nova Headphones')).toHaveValue(25))

    // An unchanged value is not sent.
    await userEvent.click(screen.getByLabelText('Stock of Aurora Speaker'))
    await userEvent.tab()
    expect(bodies).toHaveLength(1)
  })

  it('deletes a product only after confirmation, explains a conflict and drops the row', async () => {
    signInAsAdmin()
    let deletes = 0
    const catalog = catalogHandlers([summary(1, 'Aurora Speaker'), summary(2, 'Nova Headphones', 3)])
    server.use(
      ...catalog.handlers,
      http.delete('*/api/v1/products/1', () => {
        if (deletes++ === 0) return problem(409, 'The request conflicts with existing data')
        catalog.details.delete(1)
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderRoute('/admin/products')

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Aurora Speaker' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete Aurora Speaker?' })
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(deletes).toBe(0)

    const confirm = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Delete Aurora Speaker' }))
      await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    }
    await confirm()
    expect(
      await screen.findByText('Aurora Speaker is in a cart or an order and cannot be deleted.'),
    ).toBeInTheDocument()

    // The list still returns the product (the API caches list pages), but its row goes.
    await confirm()
    expect(await screen.findByText('Product deleted')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Aurora Speaker' })).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: 'Nova Headphones' })).toBeInTheDocument()
    expect(deletes).toBe(2)
  })

  it('creates a product with its guide', async () => {
    signInAsAdmin()
    const bodies: Record<string, unknown>[] = []
    server.use(
      productsHandler(),
      http.post('*/api/v1/products', async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>)
        return HttpResponse.json(productDetails(0), { status: 201 })
      }),
    )
    const router = renderRoute('/admin/products/new')

    await userEvent.type(await screen.findByLabelText('Name'), 'Aurora Speaker')
    await userEvent.type(screen.getByLabelText('SKU'), 'aur-spk-001')
    await userEvent.click(screen.getByRole('combobox', { name: 'Category' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Audio' }))
    await userEvent.type(screen.getByLabelText('Price'), '59')
    await userEvent.type(screen.getByLabelText('Description'), 'Portable speaker')
    await userEvent.type(screen.getByLabelText('Guide text'), '## Overview{Enter}A speaker.')
    await userEvent.click(screen.getByRole('button', { name: 'Create product' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/products'))
    expect(bodies).toHaveLength(1)
    expect(bodies[0]).toMatchObject({
      sku: 'AUR-SPK-001',
      categoryId: 1,
      name: 'Aurora Speaker',
      price: 59,
      currency: 'USD',
      description: 'Portable speaker',
      userGuide: '## Overview\nA speaker.',
      guideSections: ['Overview'],
    })
    expect(await screen.findByText('Product created')).toBeInTheDocument()
  })

  it('does not submit a product with missing or invalid fields', async () => {
    signInAsAdmin()
    let posts = 0
    server.use(
      http.post('*/api/v1/products', () => {
        posts++
        return HttpResponse.json(productDetails())
      }),
    )
    renderRoute('/admin/products/new')

    await userEvent.type(await screen.findByLabelText('SKU'), 'a b')
    await userEvent.type(screen.getByLabelText('Rating (0-5)'), '7')
    await userEvent.click(screen.getByRole('button', { name: 'Create product' }))
    expect(screen.getByLabelText('Name')).toBeInvalid()
    expect(screen.getByLabelText('SKU')).toBeInvalid()
    expect(screen.getByLabelText('Rating (0-5)')).toBeInvalid()
    expect(screen.getByLabelText('Guide text')).toBeInvalid()
    expect(posts).toBe(0)
  })

  it('edits a product, prefilled with its guide, and shows validation and conflict errors', async () => {
    signInAsAdmin()
    const bodies: Record<string, unknown>[] = []
    const answers = [
      problem(400, 'Request validation failed', [{ field: 'dimensions.width', message: 'must be greater than 0' }]),
      problem(409, 'The request conflicts with existing data'),
    ]
    server.use(
      ...productHandlers(),
      http.put('*/api/v1/products/7', async ({ request }) => {
        bodies.push((await request.json()) as Record<string, unknown>)
        return answers.shift()!
      }),
    )
    renderRoute('/admin/products/7')

    expect(await screen.findByLabelText('Name')).toHaveValue('Aurora Speaker')
    expect(screen.getByRole('heading', { name: 'Aurora Speaker' })).toBeInTheDocument()
    expect(screen.getByLabelText('Guide text')).toHaveValue(guide)
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Category' })).toHaveTextContent('Audio'))
    expect(screen.getByLabelText("Attributes (one 'key: value' per line)")).toHaveValue(
      'weight: 0.6 kg\nreturnPolicy: 30 days\navailability: In Stock',
    )

    await userEvent.click(screen.getByRole('button', { name: 'Save product' }))
    expect(await screen.findByText('must be greater than 0')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Request validation failed')
    expect(bodies[0]).toMatchObject({ sku: product.sku, guideSections: ['Overview', 'Pairing'], userGuide: guide })

    await userEvent.click(screen.getByRole('button', { name: 'Save product' }))
    expect(await screen.findByText('Another product already has this SKU.')).toBeInTheDocument()
  })
})

describe('admin categories', () => {
  it('creates a category in a dialog', async () => {
    signInAsAdmin()
    const bodies: unknown[] = []
    server.use(
      http.post('*/api/v1/categories', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json({ id: 3, slug: 'smart-home', name: 'Smart Home', description: '' }, { status: 201 })
      }),
    )
    renderRoute('/admin/categories')

    expect(await screen.findByRole('cell', { name: 'Fashion' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'New category' }))
    const dialog = await screen.findByRole('dialog', { name: 'New category' })
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Smart Home')
    await userEvent.type(within(dialog).getByLabelText('Slug (used in links)'), 'Smart-Home')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create category' }))

    expect(await screen.findByText('Category created')).toBeInTheDocument()
    expect(bodies).toEqual([{ slug: 'smart-home', name: 'Smart Home' }])
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('edits a category and shows a duplicate slug and field errors', async () => {
    signInAsAdmin()
    const answers = [
      problem(400, 'Request validation failed', [
        { field: 'slug', message: "must be 1-60 lower-case letters, digits or '-'" },
      ]),
      problem(409, 'The request conflicts with existing data'),
    ]
    const bodies: unknown[] = []
    server.use(
      http.put('*/api/v1/categories/1', async ({ request }) => {
        bodies.push(await request.json())
        return answers.shift()!
      }),
    )
    renderRoute('/admin/categories')

    await userEvent.click(await screen.findByRole('button', { name: 'Edit Audio' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit Audio' })
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Audio')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save category' }))
    expect(await within(dialog).findByText("must be 1-60 lower-case letters, digits or '-'")).toBeInTheDocument()
    expect(bodies[0]).toEqual({ slug: 'audio', name: 'Audio', description: categories[0].description })

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save category' }))
    expect(await within(dialog).findByText('Another category already has this slug.')).toBeInTheDocument()
  })

  it('deletes a category after confirmation and explains when it still has products', async () => {
    signInAsAdmin()
    const answers = [problem(409, 'The request conflicts with existing data'), new HttpResponse(null, { status: 204 })]
    server.use(http.delete('*/api/v1/categories/2', () => answers.shift()!))
    renderRoute('/admin/categories')

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Fashion' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Fashion still has products. Move or delete them first.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Delete Fashion' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Category deleted')).toBeInTheDocument()
  })
})
