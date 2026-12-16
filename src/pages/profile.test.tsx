import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { startSession } from '@/features/auth/session'
import type { User } from '@/features/auth/useAuth'
import { categoriesHandler, customer, meHandler } from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { server } from '@/test/server'

const signIn = () => startSession({ kind: 'basic', credentials: 'Basic abc' })

function profile(user: User = { ...customer, preferences: { newsletter: true } }) {
  server.use(
    categoriesHandler,
    meHandler(user),
    http.get('*/api/v1/cart', () => HttpResponse.json({ items: [], total: 0 })),
  )
}

describe('profile', () => {
  it('shows the account and saves the default address, keeping the preferences', async () => {
    signIn()
    profile()
    const bodies: unknown[] = []
    server.use(
      http.put('*/api/v1/users/me', async ({ request }) => {
        const body = (await request.json()) as Pick<User, 'defaultAddress' | 'preferences'>
        bodies.push(body)
        return HttpResponse.json({ ...customer, ...body })
      }),
    )
    renderRoute('/profile')

    expect(await screen.findByText('customer@example.com')).toBeInTheDocument()
    expect(screen.getByText('Password')).toBeInTheDocument()
    expect(screen.getByLabelText('Address line 1')).toHaveValue('1 Main Street')

    await userEvent.clear(screen.getByLabelText('Address line 1'))
    await userEvent.type(screen.getByLabelText('Address line 1'), ' 2 Oak Avenue ')
    await userEvent.type(screen.getByLabelText('State or region (optional)'), 'IL')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Profile saved')).toBeInTheDocument()
    expect(bodies).toEqual([
      {
        defaultAddress: {
          line1: '2 Oak Avenue',
          city: 'Springfield',
          region: 'IL',
          postalCode: '62701',
          countryCode: 'US',
        },
        preferences: { newsletter: true },
      },
    ])
    expect(screen.getByLabelText('Address line 1')).toHaveValue('2 Oak Avenue')
  })

  it('starts empty without a default address and does not save an incomplete one', async () => {
    signIn()
    // The API answers `null` for a user who has never saved an address.
    profile({ ...customer, defaultAddress: null as unknown as User['defaultAddress'] })
    let saved = false
    server.use(
      http.put('*/api/v1/users/me', () => {
        saved = true
        return HttpResponse.json(customer)
      }),
    )
    renderRoute('/profile')

    expect(await screen.findByLabelText('Address line 1')).toHaveValue('')
    await userEvent.type(screen.getByLabelText('Address line 1'), '1 Main Street')
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(screen.getByLabelText('City')).toBeInvalid()
    expect(saved).toBe(false)
  })

  it('shows the API error', async () => {
    signIn()
    profile()
    server.use(
      http.put('*/api/v1/users/me', () =>
        HttpResponse.json(
          { status: 400, title: 'Bad Request', detail: 'countryCode: must be an ISO 3166-1 alpha-2 code' },
          { status: 400 },
        ),
      ),
    )
    renderRoute('/profile')
    await userEvent.click(await screen.findByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('countryCode: must be an ISO 3166-1 alpha-2 code')
  })

  it('is linked from the account menu', async () => {
    signIn()
    profile()
    const router = renderRoute('/cart')
    await userEvent.click(await screen.findByRole('button', { name: 'Account' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Profile' }))
    expect(router.state.location.pathname).toBe('/profile')
  })

  it('sends signed-out users to sign in', async () => {
    server.use(categoriesHandler)
    const router = renderRoute('/profile')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })
})
