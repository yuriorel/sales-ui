import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { api, ApiError, data } from '@/api/client'
import type { components } from '@/api/schema'
import { hasSession } from '@/features/auth/session'
import { useAuth } from '@/features/auth/useAuth'

export type Cart = components['schemas']['Cart']

export const emptyCart: Cart = { items: [], total: 0 }

export const cartQuery = queryOptions({
  queryKey: ['cart'],
  queryFn: () => data(api.GET('/api/v1/cart')),
  enabled: hasSession,
})

const errorToast = (fallback: string) => (error: Error) =>
  toast.error(error instanceof ApiError ? (error.detail ?? error.message) : fallback)

/// Adds a product to the cart; signed-out shoppers are sent to sign in and back to this page.
export function useAddToCart() {
  const { signedIn } = useAuth()
  const { pathname, search } = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const add = useMutation({
    mutationFn: (item: { productId: number; quantity: number; name: string }) =>
      data(api.POST('/api/v1/cart/items', { body: { productId: item.productId, quantity: item.quantity } })),
    onSuccess: (cart, item) => {
      queryClient.setQueryData(cartQuery.queryKey, cart)
      toast.success('Added to cart', {
        description: `${item.quantity} x ${item.name}`,
        action: { label: 'View cart', onClick: () => navigate('/cart') },
      })
    },
    onError: errorToast('Could not add to cart'),
  })

  return {
    add: (item: { productId: number; quantity: number; name: string }) =>
      signedIn ? add.mutate(item) : navigate(`/login?returnTo=${encodeURIComponent(pathname + search)}`),
    pending: add.isPending,
  }
}

/// Changes a line's quantity, removes a line or clears the cart; each call answers with the new cart.
export function useEditCart() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      change: { productId: number; quantity: number } | { productId: number; remove: true } | { clear: true },
    ): Promise<Cart> => {
      if ('clear' in change) {
        await api.DELETE('/api/v1/cart')
        return emptyCart
      }
      const path = { productId: change.productId }
      return 'remove' in change
        ? data(api.DELETE('/api/v1/cart/items/{productId}', { params: { path } }))
        : data(api.PATCH('/api/v1/cart/items/{productId}', { params: { path }, body: { quantity: change.quantity } }))
    },
    onSuccess: (cart) => queryClient.setQueryData(cartQuery.queryKey, cart),
    onError: errorToast('Could not update the cart'),
  })
}
