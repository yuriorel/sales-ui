import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { startSession } from '@/features/auth/session'
import {
  categoriesHandler,
  customer,
  meHandler,
  productDetails,
  productHandlers,
  productsHandler,
  summary,
} from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { server } from '@/test/server'

const lastQuery = (requests: URLSearchParams[]) => Object.fromEntries(requests.at(-1)!)

describe('home page', () => {
  it('shows the hero, category tiles and the top rated and new products', async () => {
    const requests: URLSearchParams[] = []
    server.use(categoriesHandler, productsHandler(undefined, 1, requests))
    renderRoute('/')

    expect(screen.getByRole('heading', { name: 'Sales Online' })).toBeInTheDocument()
    const tiles = screen.getByRole('region', { name: 'Shop by category' })
    expect(await within(tiles).findByRole('link', { name: /Audio/ })).toHaveAttribute(
      'href',
      '/products?category=audio',
    )
    const topRated = screen.getByRole('region', { name: 'Top rated' })
    expect(await within(topRated).findByRole('link', { name: /Aurora Speaker/ })).toHaveAttribute('href', '/products/1')
    expect(screen.getByRole('region', { name: 'New arrivals' })).toBeInTheDocument()
    expect(requests.map((r) => r.toString()).sort()).toEqual(['sort=NEWEST&size=8', 'sort=RATING&size=8'])
  })
})

describe('product listing', () => {
  it('requests the products for the filters in the URL', async () => {
    const requests: URLSearchParams[] = []
    server.use(categoriesHandler, productsHandler(undefined, 1, requests))
    renderRoute('/products?category=audio&tag=bluetooth&tag=portable&match=all&sort=PRICE&page=2')

    expect(await screen.findByRole('heading', { name: 'Audio' })).toBeInTheDocument()
    const list = requests.find((r) => r.get('size') === '24')!
    expect(list.getAll('tag')).toEqual(['bluetooth', 'portable'])
    expect(Object.fromEntries(list)).toMatchObject({ category: 'audio', matchAll: 'true', sort: 'PRICE', page: '1' })
    expect(screen.getByRole('button', { name: 'Remove bluetooth' })).toBeInTheDocument()
  })

  it('shows product cards with price, rating and low stock', async () => {
    server.use(categoriesHandler, productsHandler())
    renderRoute('/products')

    const card = await screen.findByRole('link', { name: /Nova Headphones/ })
    expect(card).toHaveAttribute('href', '/products/2')
    expect(card).toHaveTextContent('$59.00')
    expect(within(card).getByLabelText('Rated 4.5 out of 5')).toBeInTheDocument()
    expect(card).toHaveTextContent('Only 3 left')
    expect(screen.getByText('2 products')).toBeInTheDocument()
  })

  it('keeps filter changes in the URL and goes back to page 1', async () => {
    server.use(categoriesHandler, productsHandler())
    const router = renderRoute('/products?category=audio&page=3')
    const filters = screen.getByRole('complementary', { name: 'Filters' })

    await userEvent.click(await within(filters).findByRole('checkbox', { name: 'bluetooth' }))
    expect(router.state.location.search).toBe('?category=audio&tag=bluetooth')

    await userEvent.click(within(filters).getByRole('radio', { name: 'All' }))
    expect(router.state.location.search).toBe('?category=audio&tag=bluetooth&match=all')

    await userEvent.click(screen.getByRole('button', { name: 'Remove bluetooth' }))
    expect(router.state.location.search).toBe('?category=audio&match=all')

    await userEvent.click(within(filters).getByRole('button', { name: 'Fashion' }))
    expect(router.state.location.search).toBe('?category=fashion&match=all')

    await userEvent.click(screen.getByRole('button', { name: 'Clear all' }))
    expect(router.state.location.search).toBe('?match=all')
  })

  it('changes the sort order', async () => {
    const requests: URLSearchParams[] = []
    server.use(categoriesHandler, productsHandler(undefined, 1, requests))
    const router = renderRoute('/products?page=2')

    await userEvent.click(screen.getByRole('combobox', { name: 'Sort by' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Price: high to low' }))

    expect(router.state.location.search).toBe('?sort=PRICE_DESC')
    await vi.waitFor(() => expect(lastQuery(requests)).toMatchObject({ sort: 'PRICE_DESC', page: '0' }))
  })

  it('shows numbered pages and moves between them', async () => {
    server.use(categoriesHandler, productsHandler(undefined, 10))
    const router = renderRoute('/products?page=5')

    const pagination = await screen.findByRole('navigation', { name: 'Pagination' })
    const labels = within(pagination)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') ?? b.textContent)
    expect(labels).toEqual(['Previous page', '1', '4', '5', '6', '10', 'Next page'])
    expect(within(pagination).getByRole('button', { name: '5' })).toHaveAttribute('aria-current', 'page')

    await userEvent.click(within(pagination).getByRole('button', { name: 'Next page' }))
    expect(router.state.location.search).toBe('?page=6')
  })

  it('shows an empty state when nothing matches', async () => {
    server.use(categoriesHandler, productsHandler([]))
    const router = renderRoute('/products?category=audio&tag=none')

    expect(await screen.findByText('No products match these filters.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show all products' }))
    expect(router.state.location.search).toBe('')
  })
})

describe('product page', () => {
  it('shows the product details, specifications and user guide', async () => {
    server.use(categoriesHandler, ...productHandlers())
    renderRoute('/products/7')

    expect(await screen.findByRole('heading', { name: 'Aurora Speaker', level: 1 })).toBeInTheDocument()
    const breadcrumb = screen.getByRole('navigation', { name: 'Breadcrumb' })
    expect(within(breadcrumb).getByRole('link', { name: 'Audio' })).toHaveAttribute('href', '/products?category=audio')
    expect(screen.getByText('$59.00')).toBeInTheDocument()
    expect(screen.getByText('In stock')).toBeInTheDocument()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Portable Bluetooth speaker with 20 hours of playback')

    await userEvent.click(screen.getByRole('button', { name: 'Show image 2' }))
    expect(screen.getAllByRole('img', { name: 'Aurora Speaker' })[0]).toHaveAttribute(
      'src',
      'https://img.test/aurora-2.webp',
    )

    await userEvent.click(screen.getByRole('tab', { name: 'Specifications' }))
    const specs = screen.getByRole('tabpanel')
    expect(specs).toHaveTextContent('SKUAUR-SPK-001')
    expect(specs).toHaveTextContent('return policy30 days')
    expect(specs).toHaveTextContent('Dimensions18.5 x 7.2 x 7.2 cm')
    expect(specs).not.toHaveTextContent('availability')

    await userEvent.click(screen.getByRole('tab', { name: 'User guide' }))
    expect(await screen.findByRole('heading', { name: 'Pairing' })).toHaveAttribute('id', 'guide-pairing')
    const contents = screen.getByRole('navigation', { name: 'Guide contents' })
    expect(within(contents).getByRole('link', { name: 'Pairing' })).toHaveAttribute('href', '#guide-pairing')
    expect(screen.getByText('Hold the button.')).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '20 hours' })).toBeInTheDocument()
  })

  it('shows out of stock without the add to cart button', async () => {
    server.use(categoriesHandler, ...productHandlers(0))
    renderRoute('/products/7')

    expect(await screen.findByText('Out of stock')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add to cart' })).not.toBeInTheDocument()
  })

  it('shows a product saved without brand, rating and dimensions', async () => {
    const details = productDetails()
    server.use(
      categoriesHandler,
      http.get('*/api/v1/products/7', () =>
        HttpResponse.json({ ...details, product: { ...details.product, brand: null, rating: null, dimensions: null } }),
      ),
    )
    renderRoute('/products/7')

    expect(await screen.findByRole('heading', { name: 'Aurora Speaker' })).toBeInTheDocument()
    expect(screen.queryByLabelText(/^Rated/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Specifications' }))
    expect(screen.getByText('AUR-SPK-001')).toBeInTheDocument()
    expect(screen.queryByText('Dimensions')).not.toBeInTheDocument()
    expect(screen.queryByText('Brand')).not.toBeInTheDocument()
  })

  it('shows the not-found page for an unknown product', async () => {
    server.use(
      categoriesHandler,
      http.get('*/api/v1/products/404', () =>
        HttpResponse.json(
          { title: 'Not Found', status: 404 },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    )
    renderRoute('/products/404')

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('adds the chosen quantity to the cart', async () => {
    let body: unknown
    server.use(
      categoriesHandler,
      meHandler(customer),
      ...productHandlers(2),
      http.post('*/api/v1/cart/items', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ items: [], total: 118 })
      }),
    )
    startSession({ kind: 'basic', credentials: 'Basic abc' })
    renderRoute('/products/7')

    await userEvent.click(await screen.findByRole('button', { name: 'Increase quantity' }))
    expect(screen.getByRole('button', { name: 'Increase quantity' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Add to cart' }))

    expect(await screen.findByText('Added to cart')).toBeInTheDocument()
    expect(body).toEqual({ productId: 7, quantity: 2 })
  })

  it('sends a signed-out shopper to sign in and back', async () => {
    server.use(categoriesHandler, ...productHandlers())
    const router = renderRoute('/products/7')

    await userEvent.click(await screen.findByRole('button', { name: 'Add to cart' }))

    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe('?returnTo=%2Fproducts%2F7')
  })

  it('shows the API problem when adding fails', async () => {
    server.use(
      categoriesHandler,
      meHandler(customer),
      ...productHandlers(),
      http.post('*/api/v1/cart/items', () =>
        HttpResponse.json(
          { title: 'Conflict', status: 409, detail: 'Only 12 in stock' },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    )
    startSession({ kind: 'basic', credentials: 'Basic abc' })
    renderRoute('/products/7')

    await userEvent.click(await screen.findByRole('button', { name: 'Add to cart' }))

    expect(await screen.findByText('Only 12 in stock')).toBeInTheDocument()
  })
})

describe('product grid', () => {
  it('shows the stock label only when stock is low', async () => {
    server.use(categoriesHandler, productsHandler([summary(1, 'Plenty', 20), summary(2, 'Gone', 0)]))
    renderRoute('/products')

    expect(await screen.findByRole('link', { name: /Plenty/ })).not.toHaveTextContent('stock')
    expect(screen.getByRole('link', { name: /Gone/ })).toHaveTextContent('Out of stock')
  })
})
