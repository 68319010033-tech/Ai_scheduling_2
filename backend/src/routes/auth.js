import crypto from 'node:crypto'
import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { config } from '../config.js'
import { AppError } from '../lib/errors.js'
import { createBrevoMailer } from '../lib/mailer.js'
import { createGoogleVerifier } from '../lib/googleAuth.js'
import {
  REFRESH_COOKIE,
  clearSessionCookies,
  issueSessionCookies,
  requireAuth,
  verifyRefreshToken,
} from '../middleware/auth.js'

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    ...(user.picture ? { picture: user.picture } : {}),
  }
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex')
}

export function createAuthRouter(
  store,
  mailer = createBrevoMailer(),
  googleVerifier = createGoogleVerifier()
) {
  const router = Router()

  router.get('/config', (_req, res) => {
    res.json({
      selfRegister: config.selfRegister,
      googleEnabled: googleVerifier.isConfigured(),
      googleClientId: googleVerifier.getClientId(),
      passwordResetEnabled: mailer.isConfigured(),
    })
  })

  router.post('/register', async (req, res, next) => {
    try {
      if (!config.selfRegister) {
        throw new AppError(403, 'REGISTRATION_DISABLED', 'ระบบปิดการสมัครสมาชิกด้วยตนเองชั่วคราว')
      }
      const { name, email, password } = req.body || {}
      if (!name || typeof name !== 'string' || name.trim().length < 2) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณากรอกชื่อผู้ใช้งานอย่างน้อย 2 ตัวอักษร')
      }
      if (!email || typeof email !== 'string' || !email.includes('@')) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณากรอกอีเมลให้ถูกต้อง')
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        throw new AppError(400, 'INVALID_INPUT', 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร')
      }

      const passwordHash = await bcrypt.hash(password, 10)
      const user = await store.createUser({ name, email, passwordHash })
      if (!user) {
        throw new AppError(409, 'EMAIL_EXISTS', 'อีเมลนี้ถูกใช้งานแล้ว กรุณาใช้อีเมลอื่น')
      }

      issueSessionCookies(res, user)
      return res.status(201).json({ user: publicUser(user) })
    } catch (err) {
      return next(err)
    }
  })

  router.post('/login', async (req, res, next) => {
    try {
      const { email, password } = req.body || {}
      if (!email || !password) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณากรอกอีเมลและรหัสผ่าน')
      }
      const user = await store.findUserByEmail(email)
      if (!user) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')
      }
      if (!user.passwordHash) {
        throw new AppError(
          401,
          'GOOGLE_ACCOUNT_ONLY',
          'บัญชีนี้สมัครด้วย Google กรุณาเข้าสู่ระบบด้วย Google หรือกดลืมรหัสผ่านเพื่อตั้งรหัสผ่าน'
        )
      }
      const ok = await bcrypt.compare(String(password), user.passwordHash)
      if (!ok) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'อีเมลหรือรหัสผ่านไม่ถูกต้อง')
      }

      issueSessionCookies(res, user)
      return res.json({ user: publicUser(user) })
    } catch (err) {
      return next(err)
    }
  })

  router.post('/refresh', async (req, res, next) => {
    try {
      const token = req.cookies?.[REFRESH_COOKIE]
      if (!token) {
        throw new AppError(401, 'UNAUTHENTICATED', 'ไม่พบโทเคนสำหรับต่ออายุเซสชัน')
      }
      let payload
      try {
        payload = verifyRefreshToken(token)
      } catch {
        clearSessionCookies(res)
        throw new AppError(401, 'SESSION_EXPIRED', 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่')
      }
      if (payload.typ !== 'refresh' || !payload.sub) {
        clearSessionCookies(res)
        throw new AppError(401, 'INVALID_TOKEN', 'โทเคนไม่ถูกต้อง')
      }
      const user = await store.findUserById(payload.sub)
      if (!user) {
        clearSessionCookies(res)
        throw new AppError(401, 'UNAUTHENTICATED', 'ไม่พบบัญชีผู้ใช้ กรุณาเข้าสู่ระบบใหม่')
      }
      issueSessionCookies(res, user)
      return res.json({ user: publicUser(user) })
    } catch (err) {
      return next(err)
    }
  })

  router.post('/logout', (_req, res) => {
    clearSessionCookies(res)
    res.json({ ok: true })
  })

  router.get('/me', requireAuth(store), (req, res) => {
    res.json({ user: req.user })
  })

  // POST /api/auth/forgot-password
  // Always acknowledges uniformly so attackers cannot enumerate registered emails.
  router.post('/forgot-password', async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase()
      if (!email || !email.includes('@')) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณากรอกอีเมลให้ถูกต้อง')
      }
      if (!mailer.isConfigured()) {
        throw new AppError(
          503,
          'EMAIL_NOT_CONFIGURED',
          'ระบบส่งอีเมลรีเซ็ตรหัสผ่านยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ'
        )
      }

      const user = await store.findUserByEmail(email)
      if (user) {
        const rawToken = crypto.randomBytes(32).toString('base64url')
        const tokenHash = hashToken(rawToken)
        const ttlMin = config.passwordResetTtlMin
        const expiresAt = new Date(Date.now() + ttlMin * 60 * 1000).toISOString()

        await store.createPasswordResetToken({
          userId: user.id,
          tokenHash,
          expiresAt,
        })

        const resetUrl = `${config.appOrigin}/reset-password?token=${encodeURIComponent(rawToken)}`
        await mailer.sendPasswordResetEmail({
          toEmail: user.email,
          toName: user.name,
          resetUrl,
          ttlMinutes: ttlMin,
        })
      }

      return res.json({
        ok: true,
        message: 'หากอีเมลนี้อยู่ในระบบ เราได้ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปให้แล้ว',
      })
    } catch (err) {
      return next(err)
    }
  })

  // POST /api/auth/reset-password
  router.post('/reset-password', async (req, res, next) => {
    try {
      const { token, password } = req.body || {}
      if (!token || typeof token !== 'string') {
        throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้องหรือหมดอายุแล้ว')
      }
      if (!password || typeof password !== 'string' || password.length < 6) {
        throw new AppError(400, 'INVALID_INPUT', 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร')
      }

      const tokenHash = hashToken(token)
      const record = await store.getPasswordResetToken(tokenHash)
      if (!record || record.used || new Date(record.expiresAt).getTime() <= Date.now()) {
        throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'ลิงก์ตั้งรหัสผ่านใหม่ไม่ถูกต้อง ถูกใช้งานแล้ว หรือหมดอายุ')
      }

      const newHash = await bcrypt.hash(password, 10)
      const updated = await store.updateUserPassword(record.userId, newHash)
      if (!updated) {
        throw new AppError(400, 'INVALID_OR_EXPIRED_TOKEN', 'ไม่พบบัญชีผู้ใช้สำหรับลิงก์นี้')
      }
      await store.markPasswordResetTokenUsed(tokenHash)

      return res.json({
        ok: true,
        message: 'ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านใหม่',
      })
    } catch (err) {
      return next(err)
    }
  })

  // POST /api/auth/google
  // Verifies Google Identity Services ID token server-side, signs up or links existing email account.
  router.post('/google', async (req, res, next) => {
    try {
      if (!googleVerifier.isConfigured()) {
        throw new AppError(
          503,
          'GOOGLE_AUTH_NOT_CONFIGURED',
          'ระบบเข้าสู่ระบบด้วย Google ยังไม่ได้ตั้งค่า กรุณาติดต่อผู้ดูแลระบบ'
        )
      }
      const rawToken = req.body?.credential || req.body?.idToken
      if (!rawToken || typeof rawToken !== 'string') {
        throw new AppError(400, 'INVALID_INPUT', 'ไม่พบโทเคนยืนยันตัวตนจาก Google')
      }

      let profile
      try {
        profile = await googleVerifier.verifyIdToken(rawToken)
      } catch {
        throw new AppError(
          401,
          'INVALID_GOOGLE_TOKEN',
          'โทเคนยืนยันตัวตนจาก Google ไม่ถูกต้องหรือหมดอายุ กรุณาลองใหม่อีกครั้ง'
        )
      }

      let user = await store.findUserByEmail(profile.email)
      let isNew = false
      if (!user) {
        user = await store.createUser({
          name: profile.name,
          email: profile.email,
          passwordHash: null,
          googleId: profile.googleId,
          picture: profile.picture,
          authProvider: 'google',
        })
        isNew = true
      } else if (!user.googleId) {
        user = await store.linkUserGoogle(user.id, {
          googleId: profile.googleId,
          picture: profile.picture,
        })
      }

      issueSessionCookies(res, user)
      return res.status(isNew ? 201 : 200).json({ user: publicUser(user), isNew })
    } catch (err) {
      return next(err)
    }
  })

  return router
}
