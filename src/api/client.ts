import createClient, { type Middleware } from 'openapi-fetch'
import { refreshSession } from '@/features/auth/oauth'
import { authorization } from '@/features/auth/session'
import type { paths } from './schema'

export type Violation = { field: string; message: string }

/// An RFC 9457 problem response from the sales API; validation failures list the rejected fields in `errors`.
export class ApiError extends Error {
  readonly status: number
  readonly detail?: string
  readonly correlationId?: string
  readonly errors: Violation[]

  constructor(status: number, title: string, detail?: string, correlationId?: string, errors: Violation[] = []) {
    super(title)
    this.status = status
    this.detail = detail
    this.correlationId = correlationId
    this.errors = errors
  }
}

type Problem = { title?: string; detail?: string; correlationId?: string; errors?: Violation[] }

const middleware: Middleware = {
  onRequest({ request }) {
    const value = authorization()
    if (value && !request.headers.has('Authorization')) request.headers.set('Authorization', value)
    return request
  },
  async onResponse({ response }) {
    if (response.ok) return response
    const problem: Problem = response.headers.get('Content-Type')?.includes('json') ? await response.json() : {}
    throw new ApiError(
      response.status,
      problem.title ?? response.statusText,
      problem.detail,
      problem.correlationId ?? response.headers.get('X-Correlation-Id') ?? undefined,
      problem.errors,
    )
  },
}

/// Sends a request; on a `401` for the session's credentials, refreshes them once and retries.
/// If the refresh fails the user is signed out and the request is retried without credentials, so public data still loads.
async function send(request: Request) {
  const retry = request.clone()
  const response = await fetch(request)
  if (response.status !== 401 || request.headers.get('Authorization') !== authorization()) return response
  await refreshSession()
  const value = authorization()
  if (value) retry.headers.set('Authorization', value)
  else retry.headers.delete('Authorization')
  return fetch(retry)
}

export const api = createClient<paths>({ baseUrl: window.location.origin, fetch: send })
api.use(middleware)

/// The body of a successful call; failures have already been thrown as `ApiError`.
export async function data<T>(call: Promise<{ data?: T }>): Promise<T> {
  return (await call).data as T
}
