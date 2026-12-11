import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api, data } from '@/api/client'
import type { components } from '@/api/schema'

export type SearchMode = components['schemas']['SearchResponse']['mode']

export const modes: { value: SearchMode; label: string }[] = [
  { value: 'HYBRID', label: 'Hybrid' },
  { value: 'FULLTEXT', label: 'Keyword' },
  { value: 'SEMANTIC', label: 'Semantic' },
]

export const searchQuery = (q: string, mode: SearchMode) =>
  queryOptions({
    queryKey: ['search', q, mode],
    queryFn: () => data(api.GET('/api/v1/search', { params: { query: { q, mode, limit: 20 } } })),
    placeholderData: keepPreviousData,
  })
