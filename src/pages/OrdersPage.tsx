import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { Pagination } from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ordersQuery } from '@/features/orders/queries'
import { StatusBadge } from '@/features/orders/StatusBadge'
import { formatDate, formatPrice } from '@/lib/format'

export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const { data, isPending, error } = useQuery(ordersQuery(page - 1))

  if (error) throw error

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
      {isPending ? (
        <Skeleton className="h-64" aria-busy="true" />
      ) : data.items.length === 0 ? (
        <div className="flex flex-col items-start gap-4">
          <p className="text-muted-foreground">You have not placed any orders yet.</p>
          <Button asChild>
            <Link to="/products">Start shopping</Link>
          </Button>
        </div>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Items</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <Link to={`/orders/${o.id}`} className="font-medium underline-offset-4 hover:underline">
                      {o.id.slice(0, 8)}
                    </Link>
                  </TableCell>
                  <TableCell>{formatDate(o.createdAt, false)}</TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">
                    {o.items.reduce((n, i) => n + i.quantity, 0)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatPrice(o.total, o.currency)}</TableCell>
                  <TableCell>
                    <StatusBadge status={o.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            page={page}
            total={data.totalPages}
            onChange={(p) => {
              params.set('page', String(p))
              setParams(params)
            }}
          />
        </>
      )}
    </div>
  )
}
