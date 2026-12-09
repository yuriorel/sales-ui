import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authorizeUrl } from '@/features/auth/oauth'
import { passwordSignIn } from '@/features/auth/password'
import { safeReturnTo } from '@/features/auth/session'
import { useStartBasicSession } from '@/features/auth/useAuth'

export function LoginPage() {
  const [params] = useSearchParams()
  const returnTo = safeReturnTo(params.get('returnTo'))
  const navigate = useNavigate()
  const startSession = useStartBasicSession()
  const [redirecting, setRedirecting] = useState(false)
  const signIn = useMutation({
    mutationFn: (form: FormData) => passwordSignIn(String(form.get('username')), String(form.get('password'))),
    onSuccess: (result) => {
      startSession(result)
      navigate(returnTo, { replace: true })
    },
  })

  async function oauth() {
    setRedirecting(true)
    window.location.assign(await authorizeUrl(returnTo))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    signIn.mutate(new FormData(event.currentTarget))
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <Button size="lg" onClick={oauth} disabled={redirecting}>
        Sign in with OAuth2
      </Button>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or use your username and password
        <span className="h-px flex-1 bg-border" />
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="username">Username</Label>
          <Input id="username" name="username" autoComplete="username" required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {signIn.error && (
          <p role="alert" className="text-sm text-destructive">
            {signIn.error instanceof ApiError && signIn.error.status === 401
              ? 'The username or password is incorrect.'
              : 'Sign-in failed. Please try again.'}
          </p>
        )}
        <Button type="submit" variant="outline" disabled={signIn.isPending}>
          Sign in
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        New here?{' '}
        <Link to={`/register?returnTo=${encodeURIComponent(returnTo)}`} className="text-foreground underline">
          Create an account
        </Link>
      </p>
    </div>
  )
}
