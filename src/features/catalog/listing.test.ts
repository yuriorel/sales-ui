import { describe, expect, it } from 'vitest'
import { listingFilter, listingParams, readListing } from './listing'

describe('listing URL state', () => {
  it('reads defaults from an empty query string', () => {
    expect(readListing(new URLSearchParams())).toEqual({
      category: undefined,
      tags: [],
      matchAll: false,
      sort: 'NAME',
      page: 1,
    })
  })

  it('reads every value and writes it back', () => {
    const query = 'category=audio&tag=bluetooth&tag=portable&match=all&sort=PRICE_DESC&page=3'
    const listing = readListing(new URLSearchParams(query))
    expect(listing).toEqual({
      category: 'audio',
      tags: ['bluetooth', 'portable'],
      matchAll: true,
      sort: 'PRICE_DESC',
      page: 3,
    })
    expect(listingParams(listing).toString()).toBe(query)
  })

  it('ignores an unknown sort and an invalid page', () => {
    expect(readListing(new URLSearchParams('sort=CHEAPEST&page=-2'))).toMatchObject({ sort: 'NAME', page: 1 })
    expect(readListing(new URLSearchParams('page=abc'))).toMatchObject({ page: 1 })
  })

  it('leaves default values out of the query string', () => {
    expect(listingParams({ tags: [], matchAll: false, sort: 'NAME', page: 1 }).toString()).toBe('')
  })

  it('turns the listing into an API filter with pages counted from 0', () => {
    expect(listingFilter(readListing(new URLSearchParams('category=audio&page=2')))).toEqual({
      category: 'audio',
      tag: undefined,
      matchAll: false,
      sort: 'NAME',
      page: 1,
      size: 24,
    })
  })
})
