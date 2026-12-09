/// Base64url without padding, as PKCE and OAuth2 `state` values use.
function base64url(bytes: Uint8Array) {
  return bytes.toBase64({ alphabet: 'base64url', omitPadding: true })
}

/// A random 256-bit value, used as the PKCE code verifier and as `state`.
export function randomToken() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)))
}

/// The S256 code challenge for a code verifier (RFC 7636).
export async function codeChallenge(verifier: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(digest))
}
