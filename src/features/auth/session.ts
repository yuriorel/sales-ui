/// The signed-in user's credentials, kept in `sessionStorage` so they go when the tab closes.
export type Session =
  { kind: 'oauth'; accessToken: string; refreshToken?: string } | { kind: 'basic'; credentials: string }

const key = 'session'
const listeners = new Set<() => void>()
let current: Session | null = JSON.parse(sessionStorage.getItem(key) ?? 'null')

function store(session: Session | null) {
  current = session
  if (session) sessionStorage.setItem(key, JSON.stringify(session))
  else sessionStorage.removeItem(key)
}

export function getSession() {
  return current
}

/// For `enabled` of queries that need a signed-in user. Read when the cache resets on sign-out, before React renders
/// the change, so these queries are not refetched without credentials.
export const hasSession = () => current !== null

/// Listens for sign-in and sign-out (not for token refreshes).
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function startSession(session: Session) {
  store(session)
  listeners.forEach((listener) => listener())
}

export function clearSession() {
  store(null)
  listeners.forEach((listener) => listener())
}

/// Replaces the tokens of the current session after a refresh, without a sign-in event.
export function updateTokens(accessToken: string, refreshToken?: string) {
  store({ kind: 'oauth', accessToken, refreshToken })
}

/// The `Authorization` header value for the current session.
export function authorization() {
  if (current?.kind === 'oauth') return `Bearer ${current.accessToken}`
  if (current?.kind === 'basic') return `Basic ${current.credentials}`
}

/// A path inside this app to return to after sign-in; anything else becomes `/`.
export function safeReturnTo(path: string | null) {
  return path?.startsWith('/') && !path.startsWith('//') ? path : '/'
}
