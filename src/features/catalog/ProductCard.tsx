import { ImageOff, Star } from 'lucide-react'
import { Link } from 'react-router'
import type { components } from '@/api/schema'
import { Skeleton } from '@/components/ui/skeleton'
import { formatPrice } from '@/lib/format'
import { cn } from '@/lib/utils'

export type ProductSummary = components['schemas']['ProductSummary']

/// A product's rating; nothing for a product without one (`null` from the API).
export function Rating({ value }: { value: number | null }) {
  if (value === null) return null
  return (
    <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
      <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
      <span aria-label={`Rated ${value.toFixed(1)} out of 5`}>{value.toFixed(1)}</span>
    </span>
  )
}

export function StockLabel({ stock, className }: { stock: number; className?: string }) {
  const [text, color] =
    stock <= 0
      ? ['Out of stock', 'text-destructive']
      : stock < 5
        ? [`Only ${stock} left`, 'text-amber-600 dark:text-amber-400']
        : ['In stock', 'text-green-700 dark:text-green-400']
  return <span className={cn('text-sm font-medium', color, className)}>{text}</span>
}

export function ProductImage({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  return (
    <div
      className={cn('flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-muted', className)}
    >
      {src ? (
        <img src={src} alt={alt} loading="lazy" className="size-full object-contain" />
      ) : (
        <ImageOff className="size-8 text-muted-foreground" aria-label="No image" />
      )}
    </div>
  )
}

export function ProductCard({ product }: { product: ProductSummary }) {
  return (
    <Link to={`/products/${product.id}`} className="group flex flex-col gap-2">
      <ProductImage
        src={product.imageUrls[0]}
        alt={product.name}
        className="transition-opacity group-hover:opacity-90"
      />
      <div className="flex flex-col gap-0.5">
        <span className="text-xs text-muted-foreground">{product.brand}</span>
        <span className="line-clamp-2 font-medium group-hover:underline">{product.name}</span>
        <Rating value={product.rating} />
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-semibold">{formatPrice(product.price, product.currency)}</span>
          {product.stock < 5 && <StockLabel stock={product.stock} className="text-xs" />}
        </div>
      </div>
    </Link>
  )
}

export function ProductGrid({ products, loading }: { products?: ProductSummary[]; loading?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
      {loading
        ? Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="flex flex-col gap-2" aria-hidden>
              <Skeleton className="aspect-square rounded-lg" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-1/4" />
            </li>
          ))
        : products?.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} />
            </li>
          ))}
    </ul>
  )
}
