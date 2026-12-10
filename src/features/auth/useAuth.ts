import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { api, data } from '@/api/client'
import type { components } from '@/api/schema'
import { getSession, startSession, subscribe } from './session'

export type User = components['schemas']['UserResponse']

export const meQuery = queryOptions({
  queryKey: ['me'],
  queryFn: () => data(api.GET('/api/v1/users/me')),
})

/// The signed-in user (from `users/me`) and roles.
export function useAuth() {
  const session = useSyncExternalStore(subscribe, getSession)
  const { data: user, isPending } = useQuery({ ...meQuery, enabled: session !== null })
  return {
    signedIn: session !== null,
    user: session ? user : undefined,
    isAdmin: !!session && !!user?.roles.includes('ADMIN'),
    loading: session !== null && isPending,
  }
}

/// Starts a Basic session for a user whose credentials were just checked.
export function useStartBasicSession() {
  const queryClient = useQueryClient()
  return ({ credentials, user }: { credentials: string; user: User }) => {
    startSession({ kind: 'basic', credentials })
    queryClient.setQueryData(meQuery.queryKey, user)
  }
}
