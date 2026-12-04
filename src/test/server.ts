import { setupServer } from 'msw/node'

/// Mock API for unit tests; tests add handlers with `server.use(...)`.
export const server = setupServer()
