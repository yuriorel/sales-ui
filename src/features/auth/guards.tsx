import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './useAuth'

function SignIn() {
  const { pathname, search } = useLocation()
  return <Navigate to={`/login?returnTo=${encodeURIComponent(pathname + search)}`} replace />
}

/// Shows the child routes to signed-in users and sends others to sign in.
export function RequireAuth() {
  return useAuth().signedIn ? <Outlet /> : <SignIn />
}

/// Shows the child routes to admins, sends signed-out users to sign in and others to the home page.
export function RequireAdmin() {
  const { signedIn, isAdmin, loading } = useAuth()
  if (!signedIn) return <SignIn />
  if (loading) return null
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />
}
