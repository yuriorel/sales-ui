import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { NotFoundPage } from './NotFoundPage'

export function ErrorPage() {
  const error = useRouteError()
  if ((isRouteErrorResponse(error) || error instanceof ApiError) && error.status === 404) return <NotFoundPage />

  return (
    <div className="flex flex-col items-center gap-4 px-4 py-24 text-center">
      <h1 className="text-3xl font-semibold">Something went wrong</h1>
      {error instanceof ApiError ? (
        <>
          <p className="text-muted-foreground">{error.detail ?? error.message}</p>
          {error.correlationId && <p className="text-xs text-muted-foreground">Reference: {error.correlationId}</p>}
        </>
      ) : (
        <p className="text-muted-foreground">An unexpected error occurred. Please try again.</p>
      )}
      <Button asChild>
        <Link to="/">Go to the home page</Link>
      </Button>
    </div>
  )
}
