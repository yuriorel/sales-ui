import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api, data } from '@/api/client'
import type { operations } from '@/api/schema'

export type ProductFilter = NonNullable<operations['list']['parameters']['query']>

export const categoriesQuery = queryOptions({
  queryKey: ['categories'],
  queryFn: () => data(api.GET('/api/v1/categories')),
  staleTime: 10 * 60_000,
})

export const productsQuery = (query: ProductFilter) =>
  queryOptions({
    queryKey: ['products', query],
    queryFn: () => data(api.GET('/api/v1/products', { params: { query } })),
    placeholderData: keepPreviousData,
  })

/// The tags used in a category, for the tag filter. The API has no tag list, so this reads the category's products
/// (up to 100, more than any category holds) and collects their tags.
export const tagsQuery = (category: string) =>
  queryOptions({
    queryKey: ['tags', category],
    queryFn: async () => {
      const page = await data(api.GET('/api/v1/products', { params: { query: { category, size: 100 } } }))
      return [...new Set(page.items.flatMap((p) => p.tags))].sort()
    },
    staleTime: 10 * 60_000,
  })

export const productQuery = (id: number) =>
  queryOptions({
    queryKey: ['product', id],
    queryFn: () => data(api.GET('/api/v1/products/{id}', { params: { path: { id } } })),
  })

export const guideQuery = (id: number) =>
  queryOptions({
    queryKey: ['product', id, 'guide'],
    queryFn: () => data(api.GET('/api/v1/products/{id}/guide', { params: { path: { id } }, parseAs: 'text' })),
  })
