import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { api, ApiError } from '@/api/client'
import { server } from '@/test/server'
import { authorizeUrl, signOut } from './oauth'
import { codeChallenge } from './pkce'
import { getSession, startSession } from './session'

/// Records the form bodies posted to the broker's token endpoint, answering with `reply`.
function tokenEndpoint(reply: () => Response) {
  const calls: URLSearchParams[] = []
  server.use(
    http.post('*/oauth/token', async ({ request }) => {
      calls.push(new URLSearchParams(await request.text()))
      return reply()
    }),
  )
  return calls
}

/// A cart endpoint that accepts only the `new` access token.
function cartAcceptingNewToken() {
  server.use(
    http.get('*/api/v1/cart', ({ request }) =>
      request.headers.get('Authorization') === 'Bearer new'
        ? HttpResponse.json({ items: [] })
        : HttpResponse.json({ title: 'Unauthorized', status: 401 }, { status: 401 }),
    ),
  )
}

describe('authorizeUrl', () => {
  it('builds the broker URL with PKCE and stores the pending sign-in', async () => {
    const url = new URL(await authorizeUrl('/products?category=audio'))
    const pending = JSON.parse(sessionStorage.getItem('oauth')!)
    expect(url.origin + url.pathname).toBe('https://localhost:8443/authorize')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      response_type: 'code',
      client_id: 'spa-app',
      redirect_uri: `${window.location.origin}/callback`,
      scope: 'openid profile email',
      state: pending.state,
      code_challenge: await codeChallenge(pending.verifier),
      code_challenge_method: 'S256',
    })
    expect(pending.returnTo).toBe('/products?category=audio')
  })
})

describe('refresh on 401', () => {
  it('refreshes the tokens once and retries the request', async () => {
    startSession({ kind: 'oauth', accessToken: 'old', refreshToken: 'r1' })
    cartAcceptingNewToken()
    const calls = tokenEndpoint(() => HttpResponse.json({ access_token: 'new', refresh_token: 'r2' }))

    const { data } = await api.GET('/api/v1/cart')

    expect(data).toEqual({ items: [] })
    expect(calls).toHaveLength(1)
    expect(Object.fromEntries(calls[0])).toEqual({
      grant_type: 'refresh_token',
      refresh_token: 'r1',
      client_id: 'spa-app',
    })
    expect(getSession()).toEqual({ kind: 'oauth', accessToken: 'new', refreshToken: 'r2' })
  })

  it('shares one refresh between concurrent requests', async () => {
    startSession({ kind: 'oauth', accessToken: 'old', refreshToken: 'r1' })
    cartAcceptingNewToken()
    const calls = tokenEndpoint(() => HttpResponse.json({ access_token: 'new', refresh_token: 'r2' }))

    await Promise.all([api.GET('/api/v1/cart'), api.GET('/api/v1/cart')])

    expect(calls).toHaveLength(1)
  })

  it('signs out when the refresh fails', async () => {
    startSession({ kind: 'oauth', accessToken: 'old', refreshToken: 'r1' })
    cartAcceptingNewToken()
    tokenEndpoint(() => HttpResponse.json({ error: 'invalid_grant' }, { status: 400 }))

    const error = await api.GET('/api/v1/cart').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401 })
    expect(getSession()).toBeNull()
  })

  it('loads public data signed out when the refresh fails', async () => {
    startSession({ kind: 'oauth', accessToken: 'old', refreshToken: 'r1' })
    server.use(
      http.get('*/api/v1/categories', ({ request }) =>
        request.headers.has('Authorization')
          ? HttpResponse.json({ status: 401 }, { status: 401 })
          : HttpResponse.json([]),
      ),
    )
    tokenEndpoint(() => HttpResponse.json({ error: 'invalid_grant' }, { status: 400 }))

    await expect(api.GET('/api/v1/categories')).resolves.toMatchObject({ data: [] })
    expect(getSession()).toBeNull()
  })

  it('does not retry a second time when the new token is rejected too', async () => {
    startSession({ kind: 'oauth', accessToken: 'old', refreshToken: 'r1' })
    let cartCalls = 0
    server.use(
      http.get('*/api/v1/cart', () => {
        cartCalls++
        return HttpResponse.json({ title: 'Unauthorized', status: 401 }, { status: 401 })
      }),
    )
    const calls = tokenEndpoint(() => HttpResponse.json({ access_token: 'new', refresh_token: 'r2' }))

    await expect(api.GET('/api/v1/cart')).rejects.toMatchObject({ status: 401 })
    expect(cartCalls).toBe(2)
    expect(calls).toHaveLength(1)
  })

  it('signs out a password session on 401', async () => {
    startSession({ kind: 'basic', credentials: 'Y3VzdG9tZXI6b2xk' })
    server.use(http.get('*/api/v1/cart', () => HttpResponse.json({ status: 401 }, { status: 401 })))

    await expect(api.GET('/api/v1/cart')).rejects.toMatchObject({ status: 401 })
    expect(getSession()).toBeNull()
  })
})

describe('signOut', () => {
  it('revokes both OAuth2 tokens and clears the session', async () => {
    const revoked: Record<string, string>[] = []
    server.use(
      http.post('*/oauth/revoke', async ({ request }) => {
        revoked.push(Object.fromEntries(new URLSearchParams(await request.text())))
        return new HttpResponse(null, { status: 200 })
      }),
    )
    startSession({ kind: 'oauth', accessToken: 'a1', refreshToken: 'r1' })

    await signOut()

    expect(getSession()).toBeNull()
    expect(sessionStorage.getItem('session')).toBeNull()
    expect(revoked).toEqual(
      expect.arrayContaining([
        { token: 'a1', token_type_hint: 'access_token', client_id: 'spa-app' },
        { token: 'r1', token_type_hint: 'refresh_token', client_id: 'spa-app' },
      ]),
    )
  })

  it('clears a password session without calling the broker', async () => {
    startSession({ kind: 'basic', credentials: 'Y3VzdG9tZXI6cGFzc3dvcmQ=' })
    await signOut()
    expect(getSession()).toBeNull()
  })
})
