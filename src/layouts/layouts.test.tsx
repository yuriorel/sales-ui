import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/client'
import { startSession } from '@/features/auth/session'
import { ErrorPage } from '@/pages/ErrorPage'
import { admin, categoriesHandler, meHandler } from '@/test/fixtures'
import { renderRoute } from '@/test/render'
import { server } from '@/test/server'

describe('store layout', () => {
  it('renders the header with category links, the page and the footer', async () => {
    server.use(categoriesHandler)
    renderRoute('/')
    const nav = screen.getByRole('navigation', { name: 'Categories' })
    expect(await within(nav).findByRole('link', { name: 'Audio' })).toHaveAttribute('href', '/products?category=audio')
    expect(within(nav).getByRole('link', { name: 'Fashion' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sales Online' })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Sales Online')
  })

  it('shows the not-found page for an unknown path', async () => {
    server.use(categoriesHandler)
    renderRoute('/no-such-page')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('switches between light and dark themes and remembers the choice', async () => {
    server.use(categoriesHandler)
    renderRoute('/')
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('theme')).toBe('dark')
    await userEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(document.documentElement).not.toHaveClass('dark')
  })
})

describe('admin layout', () => {
  it('renders the sidebar with the current page marked', async () => {
    server.use(meHandler(admin))
    startSession({ kind: 'basic', credentials: 'x' })
    renderRoute('/admin')
    const nav = await screen.findByRole('navigation', { name: 'Admin' })
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Products' })).not.toHaveAttribute('aria-current')
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })
})

describe('error page', () => {
  const failing = (error: unknown) => [
    {
      path: '/',
      ErrorBoundary: ErrorPage,
      loader: () => {
        throw error
      },
      Component: () => null,
    },
  ]

  it('shows the problem detail and reference of an API error', async () => {
    renderRoute('/', failing(new ApiError(500, 'Internal Server Error', 'Database is down', 'c-3')))
    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByText('Database is down')).toBeInTheDocument()
    expect(screen.getByText('Reference: c-3')).toBeInTheDocument()
  })

  it('shows the not-found page for an API 404', async () => {
    renderRoute('/', failing(new ApiError(404, 'Not Found')))
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('shows a generic message for other errors', async () => {
    renderRoute('/', failing(new Error('boom')))
    expect(await screen.findByText('An unexpected error occurred. Please try again.')).toBeInTheDocument()
  })
})
