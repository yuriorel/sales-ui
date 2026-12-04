import { http, HttpResponse } from 'msw'

export const categories = [
  { id: 1, slug: 'audio', name: 'Audio', description: 'Speakers and headphones' },
  { id: 2, slug: 'fashion', name: 'Fashion', description: 'Clothing and shoes' },
]

export const categoriesHandler = http.get('*/api/v1/categories', () => HttpResponse.json(categories))
