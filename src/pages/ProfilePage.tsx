import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import { api, ApiError, data } from '@/api/client'
import { AddressFields } from '@/components/AddressFields'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { meQuery, useAuth } from '@/features/auth/useAuth'
import { addressFromForm, formatDate } from '@/lib/format'

export function ProfilePage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const save = useMutation({
    // The API replaces the whole profile, so the stored preferences are sent back unchanged.
    mutationFn: (form: FormData) =>
      data(
        api.PUT('/api/v1/users/me', {
          body: { defaultAddress: addressFromForm(form), preferences: user!.preferences },
        }),
      ),
    onSuccess: (saved) => {
      queryClient.setQueryData(meQuery.queryKey, saved)
      toast.success('Profile saved')
    },
  })

  if (!user)
    return (
      <div className="flex max-w-2xl flex-col gap-4" aria-busy="true">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-64" />
      </div>
    )

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate(new FormData(event.currentTarget))
  }

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
      <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-muted-foreground">Username</dt>
        <dd>{user.username}</dd>
        <dt className="text-muted-foreground">Email</dt>
        <dd>{user.email}</dd>
        <dt className="text-muted-foreground">Signs in with</dt>
        <dd>{user.authProvider === 'OAUTH2' ? 'OAuth2' : 'Password'}</dd>
        <dt className="text-muted-foreground">Member since</dt>
        <dd>{formatDate(user.createdAt, false)}</dd>
      </dl>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-1 font-semibold">Default shipping address</legend>
          <p className="text-sm text-muted-foreground">Used to fill in the address at checkout.</p>
          <AddressFields key={JSON.stringify(user.defaultAddress)} value={user.defaultAddress} />
        </fieldset>
        {save.error && (
          <p role="alert" className="text-sm text-destructive">
            {save.error instanceof ApiError
              ? (save.error.detail ?? save.error.message)
              : 'The profile could not be saved.'}
          </p>
        )}
        <Button type="submit" className="self-start" disabled={save.isPending}>
          Save
        </Button>
      </form>
    </div>
  )
}
