import { useQueries, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ProductGrid } from '@/features/catalog/ProductCard'
import { productQuery } from '@/features/catalog/queries'
import { modes, searchQuery, type SearchMode } from '@/features/search/queries'

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q')?.trim() ?? ''
  const mode = modes.find((m) => m.value === params.get('mode'))?.value ?? 'HYBRID'
  const search = useQuery({ ...searchQuery(q, mode), enabled: !!q })
  // Search hits carry no images or stock, so each hit's product is loaded for its card.
  const hits = search.data?.hits ?? []
  const details = useQueries({ queries: hits.map((h) => productQuery(h.productId)) })
  if (search.error) throw search.error
  const loading = !!q && (search.isPending || details.some((d) => d.isPending))
  const products = details.flatMap((d) =>
    d.data ? [{ ...d.data.product, stock: d.data.stock, inStock: d.data.stock > 0 }] : [],
  )

  const setMode = (value: SearchMode) => {
    params.set('mode', value)
    setParams(params)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{q ? `Results for "${q}"` : 'Search'}</h1>
          {!loading && q && (
            <p className="text-sm text-muted-foreground">
              {hits.length} {hits.length === 1 ? 'product' : 'products'}
            </p>
          )}
        </div>
        <ToggleGroup
          type="single"
          variant="outline"
          value={mode}
          onValueChange={(v) => v && setMode(v as SearchMode)}
          aria-label="Search mode"
        >
          {modes.map((m) => (
            <ToggleGroupItem key={m.value} value={m.value}>
              {m.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {!q ? (
        <p className="text-muted-foreground">Type a product name, brand or what you need in the search box.</p>
      ) : !loading && hits.length === 0 ? (
        <p className="text-muted-foreground">No products match "{q}". Try other words or another mode.</p>
      ) : (
        <ProductGrid products={products} loading={loading} />
      )}
    </div>
  )
}
