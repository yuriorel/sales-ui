import { useQueries, useQuery } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { Quantity } from '@/components/Quantity'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cartQuery, useEditCart } from '@/features/cart/queries'
import { ProductImage, StockLabel } from '@/features/catalog/ProductCard'
import { productQuery } from '@/features/catalog/queries'
import { formatPrice } from '@/lib/format'

export function CartPage() {
  const { data: cart, isPending, error } = useQuery(cartQuery)
  // Cart lines carry no images, so each line's product is loaded for its picture.
  const products = useQueries({ queries: (cart?.items ?? []).map((i) => productQuery(i.productId)) })
  const edit = useEditCart()

  if (error) throw error
  if (isPending)
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    )

  if (cart.items.length === 0)
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Your cart is empty</h1>
        <p className="text-muted-foreground">Find something you like and add it here.</p>
        <Button asChild>
          <Link to="/products">Browse products</Link>
        </Button>
      </div>
    )

  const currency = cart.items[0].currency
  const count = cart.items.reduce((n, i) => n + i.quantity, 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Cart</h1>
        <Button variant="link" className="px-0" disabled={edit.isPending} onClick={() => edit.mutate({ clear: true })}>
          Clear cart
        </Button>
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
        <ul className="flex flex-col divide-y border-y" aria-label="Cart items">
          {cart.items.map((item, i) => (
            <li key={item.productId} className="flex gap-4 py-4">
              <Link to={`/products/${item.productId}`} className="w-20 shrink-0 sm:w-24" tabIndex={-1}>
                <ProductImage src={products[i]?.data?.product.imageUrls[0]} alt={item.productName} />
              </Link>
              <div className="flex flex-1 flex-col gap-2">
                <div className="flex justify-between gap-4">
                  <Link to={`/products/${item.productId}`} className="font-medium hover:underline">
                    {item.productName}
                  </Link>
                  <span className="font-semibold tabular-nums">
                    {formatPrice(item.unitPrice * item.quantity, item.currency)}
                  </span>
                </div>
                <span className="text-sm text-muted-foreground">{formatPrice(item.unitPrice, item.currency)} each</span>
                {item.stock < 5 && <StockLabel stock={item.stock} />}
                <div className="flex items-center gap-2">
                  <Quantity
                    size="icon-sm"
                    item={item.productName}
                    value={item.quantity}
                    max={item.stock}
                    disabled={edit.isPending}
                    onChange={(quantity) => edit.mutate({ productId: item.productId, quantity })}
                  />
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${item.productName}`}
                    disabled={edit.isPending}
                    onClick={() => edit.mutate({ productId: item.productId, remove: true })}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <section aria-labelledby="summary-heading" className="flex flex-col gap-4 rounded-lg border p-4">
          <h2 id="summary-heading" className="font-semibold">
            Order summary
          </h2>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Items</dt>
              <dd>{count}</dd>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatPrice(cart.total, currency)}</dd>
            </div>
          </dl>
          <Button asChild size="lg">
            <Link to="/checkout">Checkout</Link>
          </Button>
        </section>
      </div>
    </div>
  )
}
