import type { ProductFilter } from './queries'

export type Sort = NonNullable<ProductFilter['sort']>

export const sorts: { value: Sort; label: string }[] = [
  { value: 'NAME', label: 'Name' },
  { value: 'PRICE', label: 'Price: low to high' },
  { value: 'PRICE_DESC', label: 'Price: high to low' },
  { value: 'RATING', label: 'Top rated' },
  { value: 'NEWEST', label: 'Newest' },
]

export const PAGE_SIZE = 24

/// The product listing state, kept in the URL: `category`, `tag` (repeated), `match=all`, `sort`, `page` (from 1).
export type Listing = { category?: string; tags: string[]; matchAll: boolean; sort: Sort; page: number }

export function readListing(params: URLSearchParams): Listing {
  const sort = params.get('sort')
  return {
    category: params.get('category') ?? undefined,
    tags: params.getAll('tag'),
    matchAll: params.get('match') === 'all',
    sort: sorts.some((s) => s.value === sort) ? (sort as Sort) : 'NAME',
    page: Math.max(1, Math.trunc(Number(params.get('page'))) || 1),
  }
}

/// The query string for a listing, leaving out default values.
export function listingParams({ category, tags, matchAll, sort, page }: Listing) {
  const params = new URLSearchParams()
  if (category) params.set('category', category)
  for (const tag of tags) params.append('tag', tag)
  if (matchAll) params.set('match', 'all')
  if (sort !== 'NAME') params.set('sort', sort)
  if (page > 1) params.set('page', String(page))
  return params
}

/// The API filter for a listing (the API counts pages from 0).
export function listingFilter({ category, tags, matchAll, sort, page }: Listing): ProductFilter {
  return { category, tag: tags.length ? tags : undefined, matchAll, sort, page: page - 1, size: PAGE_SIZE }
}
