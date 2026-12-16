import { useQuery } from '@tanstack/react-query'
import { ShoppingCart } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/features/auth/useAuth'
import { cartQuery } from '@/features/cart/queries'

/// Cart link with the number of items, loaded for signed-in users.
export function CartButton() {
  const { signedIn } = useAuth()
  const { data: cart } = useQuery({ ...cartQuery, enabled: signedIn })
  const count = signedIn ? (cart?.items.reduce((n, i) => n + i.quantity, 0) ?? 0) : 0
  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link to="/cart" aria-label={count ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart'}>
        <ShoppingCart />
        {count > 0 && (
          <span
            aria-hidden
            className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[0.65rem] font-semibold text-primary-foreground tabular-nums"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
      </Link>
    </Button>
  )
}
