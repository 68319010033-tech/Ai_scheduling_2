import { OAuth2Client } from 'google-auth-library'
import { config } from '../config.js'

export function createGoogleVerifier() {
  let client = null

  function getClient() {
    if (!client) {
      client = new OAuth2Client(config.googleClientId)
    }
    return client
  }

  return {
    isConfigured() {
      return Boolean(config.googleClientId)
    },

    getClientId() {
      return config.googleClientId || null
    },

    async verifyIdToken(idToken) {
      if (!this.isConfigured()) {
        throw new Error('Google Sign-In is not configured (set GOOGLE_CLIENT_ID)')
      }
      const ticket = await getClient().verifyIdToken({
        idToken,
        audience: config.googleClientId,
      })
      const payload = ticket.getPayload()
      if (!payload || !payload.email) {
        throw new Error('Invalid Google token payload')
      }
      if (!payload.email_verified) {
        throw new Error('Google account email is not verified')
      }
      return {
        googleId: String(payload.sub),
        email: String(payload.email).trim().toLowerCase(),
        name: String(payload.name || payload.email.split('@')[0]).trim(),
        picture: payload.picture ? String(payload.picture) : null,
      }
    },
  }
}
