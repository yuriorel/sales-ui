import { useQuery } from '@tanstack/react-query'
import { SlidersHorizontal, X } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { listingFilter, listingParams, readListing, sorts, type Listing, type Sort } from '@/features/catalog/listing'
import { ProductGrid } from '@/features/catalog/ProductCard'
import { categoriesQuery, productsQuery, tagsQuery } from '@/features/catalog/queries'
import { cn } from '@/lib/utils'

type Update = (change: Partial<Listing>) => void

function Filters({ listing, update }: { listing: Listing; update: Update }) {
  const { data: categories = [] } = useQuery(categoriesQuery)
  const { data: tags = [] } = useQuery({ ...tagsQuery(listing.category ?? ''), enabled: !!listing.category })
  const toggleTag = (tag: string) =>
    update({ tags: listing.tags.includes(tag) ? listing.tags.filter((t) => t !== tag) : [...listing.tags, tag] })

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-1">
        <h2 className="mb-1 text-sm font-semibold">Category</h2>
        {[{ slug: undefined, name: 'All products' }, ...categories].map((c) => (
          <button
            key={c.slug ?? 'all'}
            onClick={() => update({ category: c.slug, tags: [] })}
            aria-pressed={listing.category === c.slug}
            className={cn(
              'rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent',
              listing.category === c.slug ? 'bg-accent font-medium' : 'text-muted-foreground',
            )}
          >
            {c.name}
          </button>
        ))}
      </section>
      {tags.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Tags</h2>
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={listing.matchAll ? 'all' : 'any'}
              onValueChange={(v) => v && update({ matchAll: v === 'all' })}
              aria-label="Match tags"
            >
              <ToggleGroupItem value="any">Any</ToggleGroupItem>
              <ToggleGroupItem value="all">All</ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
            {tags.map((tag) => (
              <Label key={tag} className="font-normal">
                <Checkbox checked={listing.tags.includes(tag)} onCheckedChange={() => toggleTag(tag)} />
                {tag}
              </Label>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Button variant="secondary" size="sm" onClick={onRemove} aria-label={`Remove ${label}`}>
      {label} <X />
    </Button>
  )
}

export function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const listing = readListing(params)
  const { data: categories } = useQuery(categoriesQuery)
  const { data, isPending } = useQuery(productsQuery(listingFilter(listing)))
  const category = categories?.find((c) => c.slug === listing.category)

  const update: Update = (change) => setParams(listingParams({ ...listing, page: 1, ...change }))
  const changePage = (page: number) => {
    update({ page })
    window.scrollTo({ top: 0 })
  }
  const filtered = !!listing.category || listing.tags.length > 0

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">{category?.name ?? 'All products'}</h1>
        {category && <p className="mt-1 text-muted-foreground">{category.description}</p>}
      </div>
      <div className="grid gap-8 md:grid-cols-[14rem_1fr]">
        <aside className="hidden md:block" aria-label="Filters">
          <Filters listing={listing} update={update} />
        </aside>
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="outline" className="md:hidden">
                  <SlidersHorizontal /> Filters
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="overflow-y-auto p-4">
                <SheetTitle>Filters</SheetTitle>
                <Filters listing={listing} update={update} />
              </SheetContent>
            </Sheet>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {data && `${data.totalItems} ${data.totalItems === 1 ? 'product' : 'products'}`}
            </p>
            <Select value={listing.sort} onValueChange={(sort) => update({ sort: sort as Sort })}>
              <SelectTrigger className="ml-auto w-48" aria-label="Sort by">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sorts.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {filtered && (
            <div className="flex flex-wrap items-center gap-2">
              {category && <Chip label={category.name} onRemove={() => update({ category: undefined, tags: [] })} />}
              {listing.tags.map((tag) => (
                <Chip key={tag} label={tag} onRemove={() => update({ tags: listing.tags.filter((t) => t !== tag) })} />
              ))}
              <Button variant="link" size="sm" onClick={() => update({ category: undefined, tags: [] })}>
                Clear all
              </Button>
            </div>
          )}
          {data?.items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="font-medium">No products match these filters.</p>
              <Button variant="outline" onClick={() => setParams(new URLSearchParams())}>
                Show all products
              </Button>
            </div>
          ) : (
            <ProductGrid products={data?.items} loading={isPending} />
          )}
          {data && <Pagination page={listing.page} total={data.totalPages} onChange={changePage} />}
        </div>
      </div>
    </div>
  )
}
