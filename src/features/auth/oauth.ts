import { redirect, type LoaderFunctionArgs } from 'react-router'
import { codeChallenge, randomToken } from './pkce'
import { clearSession, getSession, safeReturnTo, startSession, updateTokens } from './session'

const clientId = import.meta.env.VITE_OAUTH_CLIENT_ID
const pendingKey = 'oauth'
const redirectUri = () => `${window.location.origin}/callback`
// The token and revocation endpoints are reached through the dev server proxy (`/oauth/*`).
const endpoint = (path: string) => new URL(`/oauth/${path}`, window.location.origin)

type Pending = { verifier: string; state: string; returnTo: string }
type Tokens = { access_token: string; refresh_token?: string }

/// Starts the authorization code flow with PKCE: stores the verifier, `state` and return path, and returns the broker URL to go to.
export async function authorizeUrl(returnTo: string) {
  const pending: Pending = { verifier: randomToken(), state: randomToken(), returnTo }
  sessionStorage.setItem(pendingKey, JSON.stringify(pending))
  const url = new URL('/authorize', import.meta.env.VITE_BROKER_URL)
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri(),
    scope: 'openid profile email',
    state: pending.state,
    code_challenge: await codeChallenge(pending.verifier),
    code_challenge_method: 'S256',
  }).toString()
  return url.toString()
}

async function tokenRequest(params: Record<string, string>): Promise<Tokens> {
  const response = await fetch(endpoint('token'), {
    method: 'POST',
    body: new URLSearchParams({ ...params, client_id: clientId }),
  })
  const body = await response.json()
  if (!response.ok) throw new Error(body.error_description ?? body.error ?? 'Sign-in failed.')
  return body
}

/// Finishes the flow on `/callback`: checks `state`, redeems the code and starts the session. Returns the path to go back to.
export async function completeSignIn(params: URLSearchParams) {
  const pending: Pending | null = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null')
  sessionStorage.removeItem(pendingKey)
  const error = params.get('error')
  if (error) throw new Error(params.get('error_description') ?? error)
  const code = params.get('code')
  if (!pending || !code || params.get('state') !== pending.state) {
    throw new Error('The sign-in response is not valid. Please sign in again.')
  }
  const tokens = await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri(),
    code_verifier: pending.verifier,
  })
  startSession({ kind: 'oauth', accessToken: tokens.access_token, refreshToken: tokens.refresh_token })
  return pending.returnTo
}

/// The `/callback` route loader: redeems the code and redirects to the page that started the sign-in.
export async function callbackLoader({ request }: LoaderFunctionArgs) {
  try {
    return redirect(safeReturnTo(await completeSignIn(new URL(request.url).searchParams)))
  } catch (error) {
    return { error: (error as Error).message }
  }
}

let refreshing: Promise<boolean> | undefined

/// Called on a `401`: refreshes the tokens once (shared by concurrent callers), or signs out. Returns whether to retry.
export function refreshSession() {
  refreshing ??= refresh().finally(() => (refreshing = undefined))
  return refreshing
}

async function refresh() {
  const session = getSession()
  if (session?.kind === 'oauth' && session.refreshToken) {
    try {
      const tokens = await tokenRequest({ grant_type: 'refresh_token', refresh_token: session.refreshToken })
      updateTokens(tokens.access_token, tokens.refresh_token)
      return true
    } catch {
      // The refresh token has expired or was revoked: sign out below.
    }
  }
  clearSession()
  return false
}

function revoke(token: string, hint: string) {
  return fetch(endpoint('revoke'), {
    method: 'POST',
    body: new URLSearchParams({ token, token_type_hint: hint, client_id: clientId }),
  })
}

/// Ends the session; OAuth2 tokens are revoked at the broker.
export async function signOut() {
  const session = getSession()
  clearSession()
  if (session?.kind !== 'oauth') return
  await Promise.allSettled([
    revoke(session.accessToken, 'access_token'),
    session.refreshToken && revoke(session.refreshToken, 'refresh_token'),
  ])
}
