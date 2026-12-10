import { api, data } from '@/api/client'
import type { components } from '@/api/schema'

type RegisterRequest = components['schemas']['RegisterRequest']

function basicCredentials(username: string, password: string) {
  return new TextEncoder().encode(`${username}:${password}`).toBase64()
}

/// Checks a username and password against the sales API (`GET users/me` with Basic).
export async function passwordSignIn(username: string, password: string) {
  const credentials = basicCredentials(username, password)
  const user = await data(api.GET('/api/v1/users/me', { headers: { Authorization: `Basic ${credentials}` } }))
  return { credentials, user }
}

/// Registers a local user and returns the credentials to sign in with.
export async function register(request: RegisterRequest) {
  const user = await data(api.POST('/api/v1/auth/register', { body: request }))
  return { credentials: basicCredentials(request.username, request.password), user }
}
