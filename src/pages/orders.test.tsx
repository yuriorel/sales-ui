import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { components } from '@/api/schema'
import { startSession } from '@/features/auth/session'
import { cart, categoriesHandler, customer, meHandler, order, productHandlers } from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { server } from '@/test/server'

type Cart = components['schemas']['Cart']
type Order = components['schemas']['Order']

const signIn = () => startSession({ kind: 'basic', credentials: 'Basic abc' })
const orderId = order().id

/// Handlers for a signed-in customer with the given cart; product 8 has no details, so its line shows no image.
function shop(current: Cart = cart()) {
  server.use(
    categoriesHandler,
    meHandler(customer),
    ...productHandlers(),
    http.get('*/api/v1/products/8', () => HttpResponse.json({ status: 404, title: 'Not Found' }, { status: 404 })),
    http.get('*/api/v1/cart', () => HttpResponse.json(current)),
  )
}

/// Answers `GET orders/{id}` with each status in turn, repeating the last; records the request count.
function orderHandler(statuses: Order['status'][], calls = { count: 0 }, reason = '') {
  return http.get(`*/api/v1/orders/${orderId}`, () => {
    const status = statuses[Math.min(calls.count++, statuses.length - 1)]
    return HttpResponse.json(order(status, reason))
  })
}

describe('cart', () => {
  it('shows the item count in the header', async () => {
    signIn()
    shop()
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json({ items: [], page: 0, size: 8, totalItems: 0, totalPages: 0 }),
      ),
    )
    renderRoute('/')
    expect(await screen.findByRole('link', { name: 'Cart, 3 items' })).toHaveAttribute('href', '/cart')
  })

  it('sends signed-out shoppers to sign in', async () => {
    server.use(categoriesHandler)
    const router = renderRoute('/cart')
    expect(screen.getByRole('link', { name: 'Cart' })).toBeInTheDocument()
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toBe('?returnTo=%2Fcart')
  })

  it('lists the items with totals and changes a quantity', async () => {
    signIn()
    shop()
    const bodies: unknown[] = []
    server.use(
      http.patch('*/api/v1/cart/items/7', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(cart(3))
      }),
    )
    renderRoute('/cart')

    const items = await screen.findByRole('list', { name: 'Cart items' })
    expect(within(items).getAllByRole('listitem')).toHaveLength(2)
    expect(within(items).getByRole('img', { name: 'Aurora Speaker' })).toBeInTheDocument()
    expect(within(items).getByText('Only 3 left')).toBeInTheDocument()
    expect(screen.getByText('$218.00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Increase quantity of Nova Headphones' })).toBeEnabled()

    await userEvent.click(screen.getByRole('button', { name: 'Increase quantity of Aurora Speaker' }))
    expect(await screen.findByText('$277.00')).toBeInTheDocument()
    expect(bodies).toEqual([{ quantity: 3 }])
    expect(screen.getByLabelText('Quantity of Aurora Speaker')).toHaveTextContent('3')
    expect(screen.getByRole('link', { name: 'Cart, 4 items' })).toBeInTheDocument()
  })

  it('removes an item', async () => {
    signIn()
    shop()
    const { items } = cart()
    server.use(http.delete('*/api/v1/cart/items/8', () => HttpResponse.json({ items: [items[0]], total: 118 })))
    renderRoute('/cart')

    await userEvent.click(await screen.findByRole('button', { name: 'Remove Nova Headphones' }))
    await waitFor(() => expect(screen.queryByText('Nova Headphones')).not.toBeInTheDocument())
    expect(screen.getAllByText('$118.00')).not.toHaveLength(0)
  })

  it('clears the cart and shows the empty state', async () => {
    signIn()
    shop()
    let cleared = false
    server.use(
      http.delete('*/api/v1/cart', () => {
        cleared = true
        return new HttpResponse(null, { status: 204 })
      }),
    )
    renderRoute('/cart')

    await userEvent.click(await screen.findByRole('button', { name: 'Clear cart' }))
    expect(await screen.findByRole('heading', { name: 'Your cart is empty' })).toBeInTheDocument()
    expect(cleared).toBe(true)
    expect(screen.getByRole('link', { name: 'Browse products' })).toHaveAttribute('href', '/products')
  })

  it('shows an API error as a toast', async () => {
    signIn()
    shop()
    server.use(
      http.patch('*/api/v1/cart/items/7', () =>
        HttpResponse.json({ status: 409, title: 'Conflict', detail: 'Only 12 in stock' }, { status: 409 }),
      ),
    )
    renderRoute('/cart')
    await userEvent.click(await screen.findByRole('button', { name: 'Increase quantity of Aurora Speaker' }))
    expect(await screen.findByText('Only 12 in stock')).toBeInTheDocument()
  })
})

describe('checkout', () => {
  it('prefills the default address and places the order', async () => {
    signIn()
    shop()
    const bodies: unknown[] = []
    server.use(
      http.post('*/api/v1/orders', async ({ request }) => {
        bodies.push(await request.json())
        return HttpResponse.json(order(), { status: 202 })
      }),
      orderHandler(['PENDING']),
    )
    const router = renderRoute('/checkout')

    expect(await screen.findByLabelText('Address line 1')).toHaveValue('1 Main Street')
    expect(screen.getByLabelText('City')).toHaveValue('Springfield')
    expect(screen.getByLabelText('Country code')).toHaveValue('US')
    expect(screen.getByText('2 x Aurora Speaker')).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Address line 2 (optional)'), 'Apt 4')
    await userEvent.clear(screen.getByLabelText('Country code'))
    await userEvent.type(screen.getByLabelText('Country code'), 'ca')
    await userEvent.click(screen.getByRole('button', { name: 'Place order' }))

    await waitFor(() => expect(router.state.location.pathname).toBe(`/orders/${orderId}`))
    expect(bodies).toEqual([
      {
        shippingAddress: {
          line1: '1 Main Street',
          line2: 'Apt 4',
          city: 'Springfield',
          postalCode: '62701',
          countryCode: 'CA',
        },
      },
    ])
    expect(await screen.findByRole('heading', { name: 'Order 3f2a9c1e' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Cart,/ })).not.toBeInTheDocument()
  })

  it('does not submit an incomplete or invalid address', async () => {
    signIn()
    shop()
    let placed = false
    server.use(
      http.post('*/api/v1/orders', () => {
        placed = true
        return HttpResponse.json(order(), { status: 202 })
      }),
    )
    renderRoute('/checkout')

    await userEvent.clear(await screen.findByLabelText('City'))
    await userEvent.click(screen.getByRole('button', { name: 'Place order' }))
    expect(screen.getByLabelText('City')).toBeInvalid()

    await userEvent.type(screen.getByLabelText('City'), 'Springfield')
    await userEvent.clear(screen.getByLabelText('Country code'))
    await userEvent.type(screen.getByLabelText('Country code'), '1')
    await userEvent.click(screen.getByRole('button', { name: 'Place order' }))
    expect(screen.getByLabelText('Country code')).toBeInvalid()
    expect(placed).toBe(false)
  })

  it('shows the API error', async () => {
    signIn()
    shop()
    server.use(
      http.post('*/api/v1/orders', () =>
        HttpResponse.json({ status: 400, title: 'Bad Request', detail: 'The cart mixes currencies' }, { status: 400 }),
      ),
    )
    renderRoute('/checkout')
    await userEvent.click(await screen.findByRole('button', { name: 'Place order' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('The cart mixes currencies')
  })

  it('sends shoppers with an empty cart back to the cart', async () => {
    signIn()
    shop({ items: [], total: 0 })
    const router = renderRoute('/checkout')
    await waitFor(() => expect(router.state.location.pathname).toBe('/cart'))
  })
})

describe('order', () => {
  it('polls while pending and stops on a final status', async () => {
    signIn()
    shop()
    const calls = { count: 0 }
    server.use(orderHandler(['PENDING', 'PENDING', 'CONFIRMED'], calls))
    renderRoute(`/orders/${orderId}`)

    expect(await screen.findByText('Pending')).toBeInTheDocument()
    expect(await screen.findByText('Confirmed', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Your order is confirmed.')
    expect(screen.getByText('1 Main Street')).toBeInTheDocument()
    expect(screen.getByText('$218.00')).toBeInTheDocument()
    const count = calls.count
    await new Promise((r) => setTimeout(r, 1500))
    expect(calls.count).toBe(count)
  }, 10_000)

  it('shows the reason of a rejected order', async () => {
    signIn()
    shop()
    server.use(orderHandler(['REJECTED'], undefined, 'Payment declined'))
    renderRoute(`/orders/${orderId}`)
    expect(await screen.findByText('Rejected')).toBeInTheDocument()
    expect(screen.getByText('Reason: Payment declined')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
  })

  it('cancels a confirmed order and polls until it is cancelled', async () => {
    signIn()
    shop()
    let cancelled = false
    server.use(
      http.post(`*/api/v1/orders/${orderId}/cancel`, () => {
        cancelled = true
        return new HttpResponse(null, { status: 202 })
      }),
      http.get(`*/api/v1/orders/${orderId}`, () =>
        HttpResponse.json(cancelled ? order('CANCELLED', 'Cancelled by customer') : order('CONFIRMED')),
      ),
    )
    renderRoute(`/orders/${orderId}`)

    await userEvent.click(await screen.findByRole('button', { name: 'Cancel order' }))
    expect(await screen.findByText('Cancelled', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('Reason: Cancelled by customer')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).not.toBeInTheDocument()
  })

  it('shows why an order cannot be cancelled', async () => {
    signIn()
    shop()
    server.use(
      orderHandler(['CONFIRMED']),
      http.post(`*/api/v1/orders/${orderId}/cancel`, () =>
        HttpResponse.json({ status: 409, title: 'Conflict', detail: 'Order is REJECTED' }, { status: 409 }),
      ),
    )
    renderRoute(`/orders/${orderId}`)
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel order' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Order is REJECTED')
  })
})

describe('order history', () => {
  it('lists orders with pagination in the URL', async () => {
    signIn()
    shop()
    const requests: URLSearchParams[] = []
    server.use(
      http.get('*/api/v1/orders', ({ request }) => {
        const query = new URL(request.url).searchParams
        requests.push(query)
        return HttpResponse.json({
          items: [order('CONFIRMED')],
          page: Number(query.get('page')),
          size: 10,
          totalItems: 25,
          totalPages: 3,
        })
      }),
    )
    const router = renderRoute('/orders')

    const link = await screen.findByRole('link', { name: '3f2a9c1e' })
    expect(link).toHaveAttribute('href', `/orders/${orderId}`)
    const row = link.closest('tr')!
    expect(within(row).getByText('3')).toBeInTheDocument()
    expect(within(row).getByText('$218.00')).toBeInTheDocument()
    expect(within(row).getByText('Confirmed')).toBeInTheDocument()
    expect(Object.fromEntries(requests.at(-1)!)).toEqual({ page: '0', size: '10' })

    await userEvent.click(screen.getByRole('button', { name: '2' }))
    expect(router.state.location.search).toBe('?page=2')
    await waitFor(() => expect(requests.at(-1)!.get('page')).toBe('1'))
  })

  it('shows an empty state', async () => {
    signIn()
    shop()
    server.use(
      http.get('*/api/v1/orders', () =>
        HttpResponse.json({ items: [], page: 0, size: 10, totalItems: 0, totalPages: 0 }),
      ),
    )
    renderRoute('/orders')
    expect(await screen.findByText('You have not placed any orders yet.')).toBeInTheDocument()
  })
})
