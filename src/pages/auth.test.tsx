import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { routes } from '@/app/routes'
import { RequireAuth } from '@/features/auth/guards'
import { getSession, startSession } from '@/features/auth/session'
import { admin, categories, categoriesHandler, customer, meHandler } from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { server } from '@/test/server'

const basic = (username: string, password: string) => `Basic ${btoa(`${username}:${password}`)}`

describe('callback', () => {
  const pending = { verifier: 'v1', state: 's1', returnTo: '/products?category=audio' }

  it('redeems the code and returns to the original page', async () => {
    server.use(categoriesHandler, meHandler(customer))
    let token: Record<string, string> = {}
    server.use(
      http.post('*/oauth/token', async ({ request }) => {
        token = Object.fromEntries(new URLSearchParams(await request.text()))
        return HttpResponse.json({ access_token: 'a1', refresh_token: 'r1' })
      }),
    )
    sessionStorage.setItem('oauth', JSON.stringify(pending))

    const router = renderRoute('/callback?code=c1&state=s1')

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/products'))
    expect(router.state.location.search).toBe('?category=audio')
    expect(token).toEqual({
      grant_type: 'authorization_code',
      code: 'c1',
      redirect_uri: `${window.location.origin}/callback`,
      code_verifier: 'v1',
      client_id: 'spa-app',
    })
    expect(getSession()).toEqual({ kind: 'oauth', accessToken: 'a1', refreshToken: 'r1' })
    expect(sessionStorage.getItem('oauth')).toBeNull()
  })

  it('rejects a response whose state does not match', async () => {
    server.use(categoriesHandler)
    sessionStorage.setItem('oauth', JSON.stringify(pending))

    renderRoute('/callback?code=c1&state=forged')

    expect(await screen.findByRole('heading', { name: 'Sign-in failed' })).toBeInTheDocument()
    expect(screen.getByText('The sign-in response is not valid. Please sign in again.')).toBeInTheDocument()
    expect(getSession()).toBeNull()
  })

  it('shows the error the broker returned', async () => {
    server.use(categoriesHandler)
    sessionStorage.setItem('oauth', JSON.stringify(pending))

    renderRoute('/callback?error=access_denied&error_description=User%20denied%20access&state=s1')

    expect(await screen.findByText('User denied access')).toBeInTheDocument()
  })
})

describe('login page', () => {
  it('signs in with a username and password and returns to the original page', async () => {
    server.use(categoriesHandler)
    let header: string | null = null
    server.use(
      http.get('*/api/v1/users/me', ({ request }) => {
        header = request.headers.get('Authorization')
        return HttpResponse.json(customer)
      }),
    )
    const router = renderRoute('/login?returnTo=%2Fcart')

    await userEvent.type(screen.getByLabelText('Username'), 'customer')
    await userEvent.type(screen.getByLabelText('Password'), 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/cart'))
    expect(header).toBe(basic('customer', 'password'))
    expect(getSession()).toEqual({ kind: 'basic', credentials: btoa('customer:password') })
  })

  it('shows an error for wrong credentials', async () => {
    server.use(
      categoriesHandler,
      http.get('*/api/v1/users/me', () => HttpResponse.json({ status: 401 }, { status: 401 })),
    )
    renderRoute('/login')

    await userEvent.type(screen.getByLabelText('Username'), 'customer')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The username or password is incorrect.')
    expect(getSession()).toBeNull()
  })

  it('does not return to another site', async () => {
    server.use(categoriesHandler, meHandler(customer))
    const router = renderRoute('/login?returnTo=%2F%2Fevil.example')

    await userEvent.type(screen.getByLabelText('Username'), 'customer')
    await userEvent.type(screen.getByLabelText('Password'), 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })
})

describe('register page', () => {
  async function fill(username: string, email: string, password: string) {
    await userEvent.type(screen.getByLabelText('Username'), username)
    await userEvent.type(screen.getByLabelText('Email'), email)
    await userEvent.type(screen.getByLabelText('Password'), password)
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  }

  it('registers the user and signs them in', async () => {
    let body: unknown
    server.use(
      categoriesHandler,
      http.post('*/api/v1/auth/register', async ({ request }) => {
        body = await request.json()
        return HttpResponse.json({ ...customer, username: 'jane.doe' })
      }),
    )
    const router = renderRoute('/register')

    await fill('jane.doe', 'jane@example.com', 'secret-123')

    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(body).toEqual({ username: 'jane.doe', email: 'jane@example.com', password: 'secret-123' })
    expect(getSession()).toEqual({ kind: 'basic', credentials: btoa('jane.doe:secret-123') })
    await userEvent.click(await screen.findByRole('button', { name: 'Account' }))
    expect(await screen.findByText('jane.doe')).toBeInTheDocument()
  })

  it('shows the problem detail when registration is refused', async () => {
    server.use(
      categoriesHandler,
      http.post('*/api/v1/auth/register', () =>
        HttpResponse.json(
          { title: 'Conflict', status: 409, detail: "Username 'jane.doe' is taken" },
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      ),
    )
    renderRoute('/register')

    await fill('jane.doe', 'jane@example.com', 'secret-123')

    expect(await screen.findByRole('alert')).toHaveTextContent("Username 'jane.doe' is taken")
    expect(getSession()).toBeNull()
  })

  it('applies the API rules to the fields', async () => {
    server.use(categoriesHandler)
    renderRoute('/register')

    await userEvent.type(screen.getByLabelText('Username'), 'no spaces')
    await userEvent.type(screen.getByLabelText('Email'), 'jane')
    await userEvent.type(screen.getByLabelText('Password'), 'short')

    expect(screen.getByLabelText('Username')).toBeInvalid()
    expect(screen.getByLabelText('Email')).toBeInvalid()
    // jsdom does not check minlength; the browser does.
    expect(screen.getByLabelText('Password')).toHaveAttribute('minlength', '8')
  })
})

describe('guards', () => {
  const guarded = [
    { path: '/login', Component: () => <h1>Login</h1> },
    { Component: RequireAuth, children: [{ path: '/orders', Component: () => <h1>Orders</h1> }] },
  ]

  it('sends a signed-out user to sign in with the return path', async () => {
    const router = renderRoute('/orders?page=2', guarded)
    expect(await screen.findByRole('heading', { name: 'Login' })).toBeInTheDocument()
    expect(router.state.location.search).toBe(`?returnTo=${encodeURIComponent('/orders?page=2')}`)
  })

  it('shows the page to a signed-in user', async () => {
    startSession({ kind: 'basic', credentials: 'x' })
    renderRoute('/orders', guarded)
    expect(await screen.findByRole('heading', { name: 'Orders' })).toBeInTheDocument()
  })

  it('sends a signed-out user away from the admin area to sign in', async () => {
    server.use(categoriesHandler)
    const router = renderRoute('/admin', routes)
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?returnTo=%2Fadmin')
  })

  it('sends a customer away from the admin area to the home page', async () => {
    server.use(categoriesHandler, meHandler(customer))
    startSession({ kind: 'basic', credentials: 'x' })
    const router = renderRoute('/admin')
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('shows the admin area to an admin', async () => {
    server.use(meHandler(admin))
    startSession({ kind: 'basic', credentials: 'x' })
    renderRoute('/admin')
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })
})

describe('account menu', () => {
  it('offers sign-in when signed out', async () => {
    server.use(categoriesHandler)
    renderRoute('/')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login?returnTo=%2F')
  })

  it('shows the admin link to admins and signs out', async () => {
    server.use(categoriesHandler, meHandler(admin))
    startSession({ kind: 'basic', credentials: 'x' })
    renderRoute('/')

    await userEvent.click(screen.getByRole('button', { name: 'Account' }))
    expect(await screen.findByText('admin')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Admin' })).toHaveAttribute('href', '/admin')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }))

    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(getSession()).toBeNull()
  })

  it('signs out and still shows the categories when the session cannot be refreshed', async () => {
    server.use(
      http.get('*/api/v1/categories', ({ request }) =>
        request.headers.has('Authorization')
          ? HttpResponse.json({ status: 401 }, { status: 401 })
          : HttpResponse.json(categories),
      ),
      http.get('*/api/v1/users/me', () => HttpResponse.json({ status: 401 }, { status: 401 })),
      http.post('*/oauth/token', () => HttpResponse.json({ error: 'invalid_grant' }, { status: 400 })),
    )
    startSession({ kind: 'oauth', accessToken: 'expired', refreshToken: 'expired' })
    renderRoute('/')

    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Categories' })
    expect(await within(nav).findByRole('link', { name: 'Audio' })).toBeInTheDocument()
  })

  it('hides the admin link from customers', async () => {
    server.use(categoriesHandler, meHandler(customer))
    startSession({ kind: 'basic', credentials: 'x' })
    renderRoute('/')

    await userEvent.click(screen.getByRole('button', { name: 'Account' }))
    expect(await screen.findByText('customer')).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Admin' })).not.toBeInTheDocument()
  })
})
