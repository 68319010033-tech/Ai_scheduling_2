import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { AppError } from '../lib/errors.js'

export const ACCESS_COOKIE = 'ai_sched_access'
export const REFRESH_COOKIE = 'ai_sched_refresh'

export function cookieOptions(maxAgeSec) {
  const sameSite = config.cookieSameSite === 'none' ? 'none' : 'lax'
  return {
    httpOnly: true,
    sameSite,
    secure: sameSite === 'none' ? true : config.isProd,
    path: '/api',
    maxAge: maxAgeSec * 1000,
  }
}

export function issueSessionCookies(res, user) {
  const accessToken = jwt.sign(
    { sub: user.id, email: user.email, name: user.name, typ: 'access' },
    config.jwtSecret,
    { expiresIn: config.accessTokenTtlSec }
  )
  const refreshToken = jwt.sign(
    { sub: user.id, typ: 'refresh' },
    config.jwtRefreshSecret,
    { expiresIn: config.refreshTokenTtlSec }
  )
  res.cookie(ACCESS_COOKIE, accessToken, cookieOptions(config.accessTokenTtlSec))
  res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions(config.refreshTokenTtlSec))
}

export function clearSessionCookies(res) {
  res.clearCookie(ACCESS_COOKIE, { path: '/api' })
  res.clearCookie(REFRESH_COOKIE, { path: '/api' })
}

export function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret)
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, config.jwtRefreshSecret)
}

export function corsMiddleware(req, res, next) {
  const origin = req.get('origin')
  if (origin) {
    const normalized = origin.replace(/\/$/, '')
    if (config.allowedOrigins.includes(normalized)) {
      res.setHeader('Access-Control-Allow-Origin', normalized)
      res.setHeader('Access-Control-Allow-Credentials', 'true')
      res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key, X-Request-Id')
    }
  }
  if (req.method.toUpperCase() === 'OPTIONS') {
    return res.status(204).end()
  }
  return next()
}

export function originCheckMiddleware(req, _res, next) {
  const method = req.method.toUpperCase()
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next()
  }
  const origin = req.get('origin')
  if (!origin) return next()
  const normalized = origin.replace(/\/$/, '')
  if (!config.allowedOrigins.includes(normalized)) {
    return next(
      new AppError(403, 'ORIGIN_NOT_ALLOWED', 'ไม่อนุญาตให้ส่งคำขอจากต้นทางนี้', {
        origin: normalized,
      })
    )
  }
  return next()
}

export function requireAuth(store) {
  return async (req, _res, next) => {
    try {
      const token = req.cookies?.[ACCESS_COOKIE]
      if (!token) {
        throw new AppError(401, 'UNAUTHENTICATED', 'กรุณาเข้าสู่ระบบก่อนใช้งาน')
      }
      let payload
      try {
        payload = verifyAccessToken(token)
      } catch {
        throw new AppError(401, 'SESSION_EXPIRED', 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่')
      }
      if (payload.typ !== 'access' || !payload.sub) {
        throw new AppError(401, 'INVALID_TOKEN', 'โทเคนไม่ถูกต้อง')
      }
      const user = await store.findUserById(payload.sub)
      if (!user) {
        throw new AppError(401, 'UNAUTHENTICATED', 'ไม่พบบัญชีผู้ใช้ กรุณาเข้าสู่ระบบใหม่')
      }
      req.user = { id: user.id, name: user.name, email: user.email }
      return next()
    } catch (err) {
      return next(err)
    }
  }
}
