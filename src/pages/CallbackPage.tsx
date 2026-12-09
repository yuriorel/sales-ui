import { Link, useLoaderData } from 'react-router'
import { Button } from '@/components/ui/button'
import type { callbackLoader } from '@/features/auth/oauth'

/// Shown when the sign-in on `/callback` fails; on success the loader redirects.
export function CallbackPage() {
  const { error } = useLoaderData<typeof callbackLoader>()
  return (
    <div className="flex flex-col items-center gap-4 py-24 text-center">
      <h1 className="text-3xl font-semibold">Sign-in failed</h1>
      <p className="text-muted-foreground">{error}</p>
      <Button asChild>
        <Link to="/login">Sign in again</Link>
      </Button>
    </div>
  )
}
