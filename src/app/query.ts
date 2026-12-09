import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/client'
import { subscribe } from '@/features/auth/session'

/// Client errors (4xx) are not retried. Cached data is dropped when a user signs in or out.
export function createQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
      },
    },
  })
  subscribe(() => void client.resetQueries())
  return client
}
