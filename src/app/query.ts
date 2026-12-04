import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/client'

/// Client errors (4xx) are not retried.
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000,
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
      },
    },
  })
}
