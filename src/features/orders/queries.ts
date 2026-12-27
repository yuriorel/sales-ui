import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { api, data } from '@/api/client'
import { hasSession } from '@/features/auth/session'
import type { components } from '@/api/schema'

export type Order = components['schemas']['Order']
export type OrderStatus = Order['status']

export const ordersQuery = (page: number) =>
  queryOptions({
    queryKey: ['orders', page],
    queryFn: () => data(api.GET('/api/v1/orders', { params: { query: { page, size: 10 } } })),
    placeholderData: keepPreviousData,
    enabled: hasSession,
  })

/// An order; polled every second while `poll` says its status is not final yet.
export const orderQuery = (id: string, poll: (status: OrderStatus) => boolean = (s) => s === 'PENDING') =>
  queryOptions({
    queryKey: ['order', id],
    queryFn: () => data(api.GET('/api/v1/orders/{id}', { params: { path: { id } } })),
    enabled: hasSession,
    refetchInterval: (query) => (query.state.data && poll(query.state.data.status) ? 1000 : false),
  })

/// `PENDING` and `CONFIRMED` orders can be cancelled.
export const cancellable = (status: OrderStatus) => status === 'PENDING' || status === 'CONFIRMED'
