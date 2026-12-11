import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'
import { clearSession } from '@/features/auth/session'
import { server } from './server'

// jsdom has no matchMedia; tests run with a light system theme.
vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }))
// Radix Select uses pointer capture and scrolling, which jsdom lacks.
Element.prototype.hasPointerCapture = () => false
Element.prototype.releasePointerCapture = () => {}
Element.prototype.scrollIntoView = () => {}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  cleanup()
  server.resetHandlers()
  clearSession()
  localStorage.clear()
  sessionStorage.clear()
  document.documentElement.className = ''
})
afterAll(() => server.close())
