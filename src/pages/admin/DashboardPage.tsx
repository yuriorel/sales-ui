import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Skeleton } from '@/components/ui/skeleton'
import { statsQuery } from '@/features/admin/queries'
import { formatPrice } from '@/lib/format'

// The stats carry no currency; the catalog prices in USD.
const price = (value: number) => formatPrice(value, 'USD')

export function DashboardPage() {
  const { data: stats, isPending, error } = useQuery(statsQuery)
  if (error) throw error

  const products = stats?.reduce((n, s) => n + s.productCount, 0) ?? 0
  const stock = stats?.reduce((n, s) => n + s.totalStock, 0) ?? 0

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      {isPending ? (
        <Skeleton className="h-64" aria-busy="true" />
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-4 sm:max-w-xl">
            {[
              ['Categories', stats.length],
              ['Products', products],
              ['Units in stock', stock],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border p-4">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{value.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Categories">
            {stats.map((s) => (
              <li key={s.categoryId} className="flex flex-col gap-3 rounded-lg border p-4">
                <Link
                  to={`/admin/products?category=${s.slug}`}
                  className="font-semibold underline-offset-4 hover:underline"
                >
                  {s.name}
                </Link>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">Products</dt>
                  <dd className="text-right tabular-nums">{s.productCount}</dd>
                  <dt className="text-muted-foreground">Units in stock</dt>
                  <dd className="text-right tabular-nums">{s.totalStock.toLocaleString()}</dd>
                  {s.productCount > 0 && (
                    <>
                      <dt className="text-muted-foreground">Price range</dt>
                      <dd className="text-right tabular-nums">
                        {price(s.minPrice)} - {price(s.maxPrice)}
                      </dd>
                      <dt className="text-muted-foreground">Average price</dt>
                      <dd className="text-right tabular-nums">{price(s.avgPrice)}</dd>
                    </>
                  )}
                </dl>
                {s.tags.length > 0 && <p className="line-clamp-2 text-xs text-muted-foreground">{s.tags.join(', ')}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
