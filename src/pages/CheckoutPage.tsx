import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { api, ApiError, data } from '@/api/client'
import { AddressFields } from '@/components/AddressFields'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/features/auth/useAuth'
import { cartQuery, emptyCart } from '@/features/cart/queries'
import { addressFromForm, formatPrice } from '@/lib/format'

export function CheckoutPage() {
  const { user } = useAuth()
  const cart = useQuery(cartQuery)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const place = useMutation({
    mutationFn: (form: FormData) =>
      data(api.POST('/api/v1/orders', { body: { shippingAddress: addressFromForm(form) } })),
    onSuccess: (order) => {
      queryClient.setQueryData(cartQuery.queryKey, emptyCart)
      queryClient.setQueryData(['order', order.id], order)
      void queryClient.invalidateQueries({ queryKey: ['orders'] })
      navigate(`/orders/${order.id}`, { replace: true })
    },
  })

  if (cart.error) throw cart.error
  if (cart.isPending || !user)
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64" />
      </div>
    )
  if (cart.data.items.length === 0 && !place.isSuccess) return <Navigate to="/cart" replace />

  const { items, total } = cart.data
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    place.mutate(new FormData(event.currentTarget))
  }

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:items-start">
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold tracking-tight">Checkout</h1>
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-4 font-semibold">Shipping address</legend>
          <AddressFields value={user.defaultAddress} />
        </fieldset>
        <p className="text-sm text-muted-foreground">
          Payment is taken when the order is confirmed. No card details are needed in this demo store.
        </p>
      </div>
      <section aria-labelledby="review-heading" className="flex flex-col gap-4 rounded-lg border p-4">
        <h2 id="review-heading" className="font-semibold">
          Review your order
        </h2>
        <ul className="flex flex-col gap-2 text-sm">
          {items.map((i) => (
            <li key={i.productId} className="flex justify-between gap-4">
              <span>
                {i.quantity} x {i.productName}
              </span>
              <span className="tabular-nums">{formatPrice(i.unitPrice * i.quantity, i.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between border-t pt-2 font-semibold">
          <span>Total</span>
          <span>{formatPrice(total, items[0]?.currency ?? 'USD')}</span>
        </div>
        {place.error && (
          <p role="alert" className="text-sm text-destructive">
            {place.error instanceof ApiError
              ? (place.error.detail ?? place.error.message)
              : 'The order could not be placed.'}
          </p>
        )}
        <Button type="submit" size="lg" disabled={place.isPending}>
          Place order
        </Button>
        <Link to="/cart" className="text-center text-sm text-muted-foreground hover:text-foreground">
          Back to cart
        </Link>
      </section>
    </form>
  )
}
