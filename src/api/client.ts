import createClient, { type Middleware } from 'openapi-fetch'
import type { paths } from './schema'

/// An RFC 9457 problem response from the sales API.
export class ApiError extends Error {
  readonly status: number
  readonly detail?: string
  readonly correlationId?: string

  constructor(status: number, title: string, detail?: string, correlationId?: string) {
    super(title)
    this.status = status
    this.detail = detail
    this.correlationId = correlationId
  }
}

type Problem = { title?: string; detail?: string; correlationId?: string }

let authorization: () => string | undefined = () => undefined

/// Sets the source of the `Authorization` header value (`Bearer ...` or `Basic ...`).
export function setAuthorization(get: () => string | undefined) {
  authorization = get
}

const middleware: Middleware = {
  onRequest({ request }) {
    const value = authorization()
    if (value) request.headers.set('Authorization', value)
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
    )
  },
}

// `fetch` is looked up per call so test mocks installed after import are used.
export const api = createClient<paths>({ baseUrl: window.location.origin, fetch: (request) => fetch(request) })
api.use(middleware)

/// The body of a successful call; failures have already been thrown as `ApiError`.
export async function data<T>(call: Promise<{ data?: T }>): Promise<T> {
  return (await call).data as T
}
