import { LoaderCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { OrderStatus } from './queries'

const styles: Record<
  OrderStatus,
  { label: string; className?: string; variant: 'secondary' | 'destructive' | 'outline' }
> = {
  PENDING: { label: 'Pending', variant: 'secondary' },
  CONFIRMED: {
    label: 'Confirmed',
    variant: 'outline',
    className: 'border-green-700/30 bg-green-700/10 text-green-700 dark:text-green-400',
  },
  REJECTED: { label: 'Rejected', variant: 'destructive' },
  CANCELLED: { label: 'Cancelled', variant: 'outline' },
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { label, variant, className } = styles[status]
  return (
    <Badge variant={variant} className={className}>
      {status === 'PENDING' && <LoaderCircle className="animate-spin" aria-hidden />}
      {label}
    </Badge>
  )
}
