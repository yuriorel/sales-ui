import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { startSession } from '@/features/auth/session'
import { categoriesHandler, customer, meHandler, product, productDetails, productHandlers } from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { server } from '@/test/server'

const hit = { productId: 7, name: 'Aurora Speaker', brand: 'Aurora', price: 59, currency: 'USD', score: 0.9 }

function searchHandler(hits = [hit], requests: URLSearchParams[] = []) {
  return http.get('*/api/v1/search', ({ request }) => {
    const query = new URL(request.url).searchParams
    requests.push(query)
    return HttpResponse.json({ query: query.get('q'), mode: query.get('mode'), hits })
  })
}

const answer = {
  answer: 'Hold the **pairing** button for 3 seconds.',
  sources: [
    { productId: 7, productName: 'Aurora Speaker', chunkIndex: 1, section: 'Pairing', similarity: 0.8 },
    { productId: 7, productName: 'Aurora Speaker', chunkIndex: 2, section: 'Pairing', similarity: 0.7 },
  ],
}

function askHandler(bodies: unknown[] = []) {
  return http.post('*/api/v1/ai/ask', async ({ request }) => {
    bodies.push(await request.json())
    return HttpResponse.json(answer)
  })
}

const signIn = () => startSession({ kind: 'basic', credentials: 'Basic abc' })

describe('search', () => {
  it('searches from the header box and shows the hits as product cards', async () => {
    const requests: URLSearchParams[] = []
    server.use(
      categoriesHandler,
      searchHandler(undefined, requests),
      ...productHandlers(),
      http.get('*/api/v1/products', () =>
        HttpResponse.json({ items: [], page: 0, size: 8, totalItems: 0, totalPages: 0 }),
      ),
    )
    const router = renderRoute('/')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search products' }), '  speaker {Enter}')
    expect(router.state.location.pathname).toBe('/search')
    expect(router.state.location.search).toBe('?q=speaker')

    const card = await screen.findByRole('link', { name: /Aurora Speaker/ })
    expect(card).toHaveAttribute('href', '/products/7')
    expect(within(card).getByRole('img', { name: 'Aurora Speaker' })).toHaveAttribute('src', product.imageUrls[0])
    expect(screen.getByRole('heading', { name: 'Results for "speaker"' })).toBeInTheDocument()
    expect(screen.getByText('1 product')).toBeInTheDocument()
    expect(Object.fromEntries(requests.at(-1)!)).toEqual({ q: 'speaker', mode: 'HYBRID', limit: '20' })
    expect(screen.getByRole('searchbox', { name: 'Search products' })).toHaveValue('speaker')
  })

  it('switches the search mode in the URL and keeps it for the next search', async () => {
    const requests: URLSearchParams[] = []
    server.use(categoriesHandler, searchHandler(undefined, requests), ...productHandlers())
    const router = renderRoute('/search?q=speaker')

    await screen.findByRole('link', { name: /Aurora Speaker/ })
    await userEvent.click(screen.getByRole('radio', { name: 'Semantic' }))
    expect(router.state.location.search).toBe('?q=speaker&mode=SEMANTIC')
    await screen.findByRole('link', { name: /Aurora Speaker/ })
    expect(requests.at(-1)!.get('mode')).toBe('SEMANTIC')

    const box = screen.getByRole('searchbox', { name: 'Search products' })
    await userEvent.clear(box)
    await userEvent.type(box, 'headphones{Enter}')
    expect(router.state.location.search).toBe('?q=headphones&mode=SEMANTIC')
  })

  it('shows an empty state when nothing matches', async () => {
    server.use(categoriesHandler, searchHandler([]))
    renderRoute('/search?q=zzz&mode=FULLTEXT')

    expect(await screen.findByText('No products match "zzz". Try other words or another mode.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Keyword' })).toBeChecked()
  })

  it('asks for a query when there is none', async () => {
    server.use(categoriesHandler)
    renderRoute('/search')

    expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument()
    expect(screen.getByText(/Type a product name/)).toBeInTheDocument()
  })
})

describe('assistant', () => {
  it('asks signed-out shoppers to sign in', async () => {
    server.use(categoriesHandler)
    renderRoute('/search')

    await userEvent.click(screen.getByRole('button', { name: 'Ask AI' }))
    const sheet = screen.getByRole('dialog', { name: 'Shopping assistant' })
    expect(within(sheet).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login?returnTo=%2Fsearch')
  })

  it('answers in the header sheet with the cited products and keeps the answers', async () => {
    const bodies: unknown[] = []
    server.use(categoriesHandler, meHandler(customer), askHandler(bodies))
    signIn()
    renderRoute('/search')

    await userEvent.click(screen.getByRole('button', { name: 'Ask AI' }))
    let sheet = screen.getByRole('dialog', { name: 'Shopping assistant' })
    await userEvent.type(within(sheet).getByRole('textbox', { name: 'Question' }), 'How do I pair it?{Enter}')

    const reply = await within(sheet).findByLabelText('Answer')
    expect(within(reply).getByText('pairing').tagName).toBe('STRONG')
    expect(bodies).toEqual([{ question: 'How do I pair it?' }])
    const sources = within(sheet).getAllByRole('listitem')
    expect(sources.map((s) => s.textContent)).toEqual(['[1] Aurora Speaker - Pairing', '[2] Aurora Speaker - Pairing'])
    expect(within(sources[0]).getByRole('link', { name: 'Aurora Speaker' })).toHaveAttribute('href', '/products/7')
    expect(within(sheet).getByRole('textbox', { name: 'Question' })).toHaveValue('')

    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByRole('button', { name: 'Ask AI' }))
    sheet = screen.getByRole('dialog', { name: 'Shopping assistant' })
    expect(within(sheet).getByText('How do I pair it?')).toBeInTheDocument()
  })

  it('scopes questions on the product page to that product', async () => {
    const bodies: unknown[] = []
    server.use(categoriesHandler, meHandler(customer), askHandler(bodies), ...productHandlers())
    signIn()
    renderRoute('/products/7')

    const box = await screen.findByRole('region', { name: 'Ask about this product' })
    await userEvent.type(within(box).getByRole('textbox', { name: 'Question' }), 'Battery life?{Enter}')
    expect(await within(box).findByLabelText('Answer')).toHaveTextContent('Hold the pairing button')
    expect(
      within(box)
        .getAllByRole('listitem')
        .map((s) => s.textContent),
    ).toEqual(['[1] Pairing', '[2] Pairing'])
    expect(bodies).toEqual([{ question: 'Battery life?', productId: 7 }])
  })

  it('shows the API error', async () => {
    server.use(
      categoriesHandler,
      meHandler(customer),
      http.get('*/api/v1/products/7', () => HttpResponse.json(productDetails())),
      http.post('*/api/v1/ai/ask', () =>
        HttpResponse.json(
          { title: 'Service Unavailable', detail: 'The assistant is busy' },
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    )
    signIn()
    renderRoute('/products/7')

    const box = await screen.findByRole('region', { name: 'Ask about this product' })
    await userEvent.type(within(box).getByRole('textbox', { name: 'Question' }), 'Battery life?{Enter}')
    expect(await within(box).findByRole('alert')).toHaveTextContent('The assistant is busy')
  })
})
