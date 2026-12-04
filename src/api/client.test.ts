import { http, HttpResponse } from 'msw'
import { afterEach, describe, expect, it } from 'vitest'
import { server } from '@/test/server'
import { categories, categoriesHandler } from '@/test/fixtures'
import { api, ApiError, data, setAuthorization } from './client'

describe('api client', () => {
  afterEach(() => setAuthorization(() => undefined))

  it('returns the body of a successful call', async () => {
    server.use(categoriesHandler)
    await expect(data(api.GET('/api/v1/categories'))).resolves.toEqual(categories)
  })

  it('adds the Authorization header when one is set', async () => {
    let header: string | null = null
    server.use(
      http.get('*/api/v1/cart', ({ request }) => {
        header = request.headers.get('Authorization')
        return HttpResponse.json({ items: [] })
      }),
    )
    setAuthorization(() => 'Bearer abc')
    await api.GET('/api/v1/cart')
    expect(header).toBe('Bearer abc')
  })

  it('sends no Authorization header when signed out', async () => {
    let header: string | null = 'unset'
    server.use(
      http.get('*/api/v1/categories', ({ request }) => {
        header = request.headers.get('Authorization')
        return HttpResponse.json([])
      }),
    )
    await api.GET('/api/v1/categories')
    expect(header).toBeNull()
  })

  it('throws an ApiError from a problem response', async () => {
    server.use(
      http.get('*/api/v1/products/:id', () =>
        HttpResponse.json(
          { title: 'Not Found', status: 404, detail: "Product '9' was not found", correlationId: 'c-1' },
          { status: 404, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    )
    const error = await api.GET('/api/v1/products/{id}', { params: { path: { id: 9 } } }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 404,
      message: 'Not Found',
      detail: "Product '9' was not found",
      correlationId: 'c-1',
    })
  })

  it('throws an ApiError for a response without a problem body', async () => {
    server.use(
      http.get(
        '*/api/v1/categories',
        () =>
          new HttpResponse('Bad Gateway', {
            status: 502,
            statusText: 'Bad Gateway',
            headers: { 'X-Correlation-Id': 'c-2' },
          }),
      ),
    )
    const error = await api.GET('/api/v1/categories').catch((e: unknown) => e)
    expect(error).toMatchObject({ status: 502, message: 'Bad Gateway', correlationId: 'c-2' })
  })
})
