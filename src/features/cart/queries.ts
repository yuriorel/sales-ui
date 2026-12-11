import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { api, ApiError, data } from '@/api/client'
import { useAuth } from '@/features/auth/useAuth'

export const cartQuery = queryOptions({
  queryKey: ['cart'],
  queryFn: () => data(api.GET('/api/v1/cart')),
})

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
      toast.success('Added to cart', { description: `${item.quantity} x ${item.name}` })
    },
    onError: (error) =>
      toast.error(error instanceof ApiError ? (error.detail ?? error.message) : 'Could not add to cart'),
  })

  return {
    add: (item: { productId: number; quantity: number; name: string }) =>
      signedIn ? add.mutate(item) : navigate(`/login?returnTo=${encodeURIComponent(pathname + search)}`),
    pending: add.isPending,
  }
}
