import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cancellable, orderQuery } from '@/features/orders/queries'
import { StatusBadge } from '@/features/orders/StatusBadge'
import { addressLines, formatDate, formatPrice } from '@/lib/format'

const messages = {
  PENDING: 'We are reserving stock and taking payment. This takes a few seconds.',
  CONFIRMED: 'Your order is confirmed.',
  REJECTED: 'Your order could not be completed.',
  CANCELLED: 'Your order was cancelled.',
}

export function OrderPage() {
  const id = useParams().id!
  const queryClient = useQueryClient()
  // Cancelling is asynchronous too: poll until the order leaves its current status.
  const [cancelRequested, setCancelRequested] = useState(false)
  const {
    data: order,
    isPending,
    error,
  } = useQuery(orderQuery(id, (s) => s === 'PENDING' || (cancelRequested && s !== 'CANCELLED' && s !== 'REJECTED')))
  const cancel = useMutation({
    mutationFn: () => api.POST('/api/v1/orders/{id}/cancel', { params: { path: { id } } }),
    onSuccess: () => {
      setCancelRequested(true)
      void queryClient.invalidateQueries({ queryKey: ['order', id] })
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
  })

  if (error) throw error
  if (isPending)
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40" />
      </div>
    )

  const last = order.statusHistory.at(-1)
  const reason = (order.status === 'REJECTED' || order.status === 'CANCELLED') && last?.reason

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Link to="/orders" className="text-sm text-muted-foreground hover:text-foreground">
          All orders
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Order {order.id.slice(0, 8)}</h1>
          <StatusBadge status={order.status} />
        </div>
        <p className="text-sm text-muted-foreground">Placed {formatDate(order.createdAt)}</p>
      </div>

      <div role="status" className="flex flex-col gap-1">
        <p>{cancelRequested && order.status !== 'CANCELLED' ? 'Cancelling your order...' : messages[order.status]}</p>
        {reason && <p className="text-sm text-muted-foreground">Reason: {reason}</p>}
      </div>

      <section aria-labelledby="items-heading" className="flex flex-col gap-3">
        <h2 id="items-heading" className="font-semibold">
          Items
        </h2>
        <ul className="flex flex-col divide-y border-y text-sm">
          {order.items.map((i) => (
            <li key={i.productId} className="flex justify-between gap-4 py-3">
              <Link to={`/products/${i.productId}`} className="hover:underline">
                {i.quantity} x {i.productName}
              </Link>
              <span className="tabular-nums">{formatPrice(i.unitPrice * i.quantity, i.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between font-semibold">
          <span>Total</span>
          <span>{formatPrice(order.total, order.currency)}</span>
        </div>
      </section>

      <section aria-labelledby="address-heading" className="flex flex-col gap-1 text-sm">
        <h2 id="address-heading" className="mb-1 text-base font-semibold">
          Shipping address
        </h2>
        {addressLines(order.shippingAddress).map((line) => (
          <span key={line}>{line}</span>
        ))}
      </section>

      {cancellable(order.status) && !cancelRequested && (
        <div className="flex flex-col items-start gap-2">
          <Button variant="outline" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
            Cancel order
          </Button>
          {cancel.error && (
            <p role="alert" className="text-sm text-destructive">
              {cancel.error instanceof ApiError
                ? (cancel.error.detail ?? cancel.error.message)
                : 'Could not cancel the order.'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
