import { http, HttpResponse } from 'msw'
import type { components } from '@/api/schema'
import type { User } from '@/features/auth/useAuth'

export const categories = [
  { id: 1, slug: 'audio', name: 'Audio', description: 'Speakers and headphones' },
  { id: 2, slug: 'fashion', name: 'Fashion', description: 'Clothing and shoes' },
]

export const categoriesHandler = http.get('*/api/v1/categories', () => HttpResponse.json(categories))

const address = { line1: '1 Main Street', city: 'Springfield', postalCode: '62701', countryCode: 'US' }

export const customer: User = {
  id: '00000000-0000-0000-0000-000000000001',
  username: 'customer',
  email: 'customer@example.com',
  authProvider: 'LOCAL',
  roles: ['CUSTOMER'],
  defaultAddress: address,
  preferences: {},
  createdAt: '2026-01-01T00:00:00Z',
}

export const admin: User = {
  ...customer,
  id: '00000000-0000-0000-0000-000000000002',
  username: 'admin',
  roles: ['ADMIN'],
}

export const meHandler = (user: User) => http.get('*/api/v1/users/me', () => HttpResponse.json(user))

export const product: components['schemas']['Product'] = {
  id: 7,
  sku: 'AUR-SPK-001',
  categoryId: 1,
  categorySlug: 'audio',
  categoryName: 'Audio',
  name: 'Aurora Speaker',
  brand: 'Aurora',
  description: 'Portable Bluetooth speaker with 20 hours of playback',
  price: 59,
  currency: 'USD',
  rating: 4.5,
  tags: ['audio', 'bluetooth'],
  imageUrls: ['https://img.test/aurora-1.webp', 'https://img.test/aurora-2.webp'],
  dimensions: { width: 18.5, height: 7.2, depth: 7.2 },
  attributes: { weight: '0.6 kg', returnPolicy: '30 days', availability: 'In Stock' },
  version: 1,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
}

export const productDetails = (stock = 12): components['schemas']['ProductDetails'] => ({
  product,
  stock,
  guide: { sections: ['Overview', 'Pairing'], wordCount: 20, embeddedChunks: 2 },
})

export const guide =
  '# Aurora Speaker User Guide\n\n## Overview\n\nA portable speaker.\n\n| Feature | Value |\n|---|---|\n| Battery | 20 hours |\n\n## Pairing\n\nHold the button.'

export const summary = (id: number, name: string, stock = 10): components['schemas']['ProductSummary'] => ({
  id,
  sku: `SKU-${id}`,
  name,
  brand: 'Aurora',
  price: 59,
  currency: 'USD',
  rating: 4.5,
  tags: ['audio', 'bluetooth'],
  imageUrls: [],
  categorySlug: 'audio',
  stock,
  inStock: stock > 0,
})

/// Product list handler: records each request's query string and returns the given items.
export function productsHandler(
  items = [summary(1, 'Aurora Speaker'), summary(2, 'Nova Headphones', 3)],
  totalPages = 1,
  requests: URLSearchParams[] = [],
) {
  return http.get('*/api/v1/products', ({ request }) => {
    const query = new URL(request.url).searchParams
    requests.push(query)
    return HttpResponse.json({
      items,
      page: Number(query.get('page') ?? 0),
      size: 24,
      totalItems: items.length,
      totalPages,
    })
  })
}

export const productHandlers = (stock?: number) => [
  http.get('*/api/v1/products/7', () => HttpResponse.json(productDetails(stock))),
  http.get('*/api/v1/products/7/guide', () =>
    HttpResponse.text(guide, { headers: { 'Content-Type': 'text/markdown' } }),
  ),
]

export const cart = (quantity = 2): components['schemas']['Cart'] => ({
  items: [
    { productId: 7, productName: 'Aurora Speaker', unitPrice: 59, currency: 'USD', quantity, stock: 12 },
    { productId: 8, productName: 'Nova Headphones', unitPrice: 100, currency: 'USD', quantity: 1, stock: 3 },
  ],
  total: 59 * quantity + 100,
})

export const order = (
  status: components['schemas']['Order']['status'] = 'PENDING',
  reason = '',
): components['schemas']['Order'] => ({
  id: '3f2a9c1e-0000-0000-0000-000000000001',
  userId: customer.id,
  username: 'customer',
  status,
  total: 218,
  currency: 'USD',
  shippingAddress: address,
  items: [
    { productId: 7, productName: 'Aurora Speaker', unitPrice: 59, currency: 'USD', quantity: 2 },
    { productId: 8, productName: 'Nova Headphones', unitPrice: 100, currency: 'USD', quantity: 1 },
  ],
  statusHistory: [{ status, at: '2026-01-02T10:00:00Z', reason }],
  createdAt: '2026-01-02T10:00:00Z',
  updatedAt: '2026-01-02T10:00:00Z',
})
