import { useMutation } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { register } from '@/features/auth/password'
import { safeReturnTo } from '@/features/auth/session'
import { useStartBasicSession } from '@/features/auth/useAuth'

export function RegisterPage() {
  const [params] = useSearchParams()
  const returnTo = safeReturnTo(params.get('returnTo'))
  const navigate = useNavigate()
  const startSession = useStartBasicSession()
  const signUp = useMutation({
    mutationFn: (form: FormData) =>
      register({
        username: String(form.get('username')),
        email: String(form.get('email')),
        password: String(form.get('password')),
      }),
    onSuccess: (result) => {
      startSession(result)
      navigate(returnTo, { replace: true })
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    signUp.mutate(new FormData(event.currentTarget))
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Create an account</h1>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            name="username"
            autoComplete="username"
            required
            pattern="[A-Za-z0-9_.]{3,50}"
            aria-describedby="username-hint"
          />
          <p id="username-hint" className="text-xs text-muted-foreground">
            3 to 50 letters, digits, underscores or dots.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            aria-describedby="password-hint"
          />
          <p id="password-hint" className="text-xs text-muted-foreground">
            At least 8 characters.
          </p>
        </div>
        {signUp.error && (
          <p role="alert" className="text-sm text-destructive">
            {signUp.error instanceof ApiError
              ? (signUp.error.detail ?? signUp.error.message)
              : 'Registration failed. Please try again.'}
          </p>
        )}
        <Button type="submit" disabled={signUp.isPending}>
          Create account
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to={`/login?returnTo=${encodeURIComponent(returnTo)}`} className="text-foreground underline">
          Sign in
        </Link>
      </p>
    </div>
  )
}
