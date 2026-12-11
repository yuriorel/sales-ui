import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ProductGrid } from '@/features/catalog/ProductCard'
import { categoriesQuery, productsQuery } from '@/features/catalog/queries'
import type { Sort } from '@/features/catalog/listing'

function ProductRow({ title, sort }: { title: string; sort: Sort }) {
  const { data, isPending } = useQuery(productsQuery({ sort, size: 8 }))
  return (
    <section className="flex flex-col gap-4" aria-labelledby={`row-${sort}`}>
      <div className="flex items-baseline justify-between">
        <h2 id={`row-${sort}`} className="text-xl font-semibold tracking-tight">
          {title}
        </h2>
        <Link to={`/products?sort=${sort}`} className="text-sm text-muted-foreground hover:text-foreground">
          View all
        </Link>
      </div>
      <ProductGrid products={data?.items} loading={isPending} />
    </section>
  )
}

export function HomePage() {
  const { data: categories, isPending } = useQuery(categoriesQuery)

  return (
    <div className="flex flex-col gap-14">
      <section className="flex flex-col items-start gap-4 rounded-2xl bg-muted px-6 py-14 sm:px-12 sm:py-20">
        <h1 className="max-w-xl text-4xl font-semibold tracking-tight sm:text-5xl">Sales Online</h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Phones, laptops, home, fashion and more. Find what you need and ask our assistant about any product.
        </p>
        <Button size="lg" asChild>
          <Link to="/products">
            Shop all products <ArrowRight />
          </Link>
        </Button>
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="categories">
        <h2 id="categories" className="text-xl font-semibold tracking-tight">
          Shop by category
        </h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          {isPending
            ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)
            : categories?.map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/products?category=${c.slug}`}
                    className="flex h-full flex-col gap-1 rounded-xl border p-4 transition-colors hover:bg-accent"
                  >
                    <span className="font-medium">{c.name}</span>
                    <span className="line-clamp-2 text-sm text-muted-foreground">{c.description}</span>
                  </Link>
                </li>
              ))}
        </ul>
      </section>

      <ProductRow title="Top rated" sort="RATING" />
      <ProductRow title="New arrivals" sort="NEWEST" />
    </div>
  )
}
