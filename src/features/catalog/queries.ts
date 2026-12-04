import { queryOptions } from '@tanstack/react-query'
import { api, data } from '@/api/client'

export const categoriesQuery = queryOptions({
  queryKey: ['categories'],
  queryFn: () => data(api.GET('/api/v1/categories')),
  staleTime: 10 * 60_000,
})
