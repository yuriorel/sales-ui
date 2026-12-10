import { describe, expect, it } from 'vitest'
import { codeChallenge, randomToken } from './pkce'

describe('pkce', () => {
  it('computes the S256 challenge of a verifier', async () => {
    await expect(codeChallenge('dBjftJeZ4CVP-mJ92K1TqvXOWcE3H3iO9-wv6l0AdYYYk')).resolves.toBe(
      'DMcv5d3_gOzv6jEO2Pq8kXRvy8VgAiH0g_vvPvakTjQ',
    )
  })

  it('makes random 43-character base64url tokens', () => {
    const token = randomToken()
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(randomToken()).not.toBe(token)
  })
})
