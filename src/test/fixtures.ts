import { http, HttpResponse } from 'msw'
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
