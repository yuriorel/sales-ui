import { queryOptions, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, data } from '@/api/client'

export const statsQuery = queryOptions({
  queryKey: ['admin', 'stats'],
  queryFn: () => data(api.GET('/api/v1/admin/stats/categories')),
})

/// Drops cached catalog data after an admin change, so the store and the admin pages show it.
export function useRefreshCatalog() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all(
      [['products'], ['product'], ['tags'], ['search'], ['categories'], ['admin']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    )
}

/// The message for a failed admin request; a `409` gets `conflict`, since the API only says that data conflicts.
export function problemText(error: unknown, conflict: string) {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.'
  if (error.status === 409) return conflict
  return error.detail ?? error.message
}
