import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const BACKEND_ROOT = path.resolve(__dirname, '..')

function detectPythonBin() {
  if (process.env.PYTHON_BIN) return process.env.PYTHON_BIN
  const winVenv = path.join(BACKEND_ROOT, '.venv', 'Scripts', 'python.exe')
  if (fs.existsSync(winVenv)) return winVenv
  const unixVenv = path.join(BACKEND_ROOT, '.venv', 'bin', 'python')
  if (fs.existsSync(unixVenv)) return unixVenv
  return process.platform === 'win32' ? 'python' : 'python3'
}

const isProd = process.env.NODE_ENV === 'production'

export const config = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  appOrigin: (process.env.APP_ORIGIN || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, ''),
  allowedOrigins: (process.env.APP_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
  cookieSameSite: (process.env.COOKIE_SAMESITE || 'lax').trim().toLowerCase(),
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-jwt-secret-change-me',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET ||
    process.env.JWT_SECRET ||
    'dev-insecure-refresh-secret-change-me',
  accessTokenTtlSec: Number(process.env.ACCESS_TOKEN_TTL_SEC || 60 * 60), // 1h
  refreshTokenTtlSec: Number(process.env.REFRESH_TOKEN_TTL_SEC || 60 * 60 * 24 * 7), // 7d
  dbAdapter: (process.env.DB_ADAPTER || 'memory').toLowerCase(),
  firebaseDatabaseUrl: (process.env.FIREBASE_DATABASE_URL || '').trim(),
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  firebaseServiceAccountPath:
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    '',
  brevoApiKey: (process.env.BREVO_API_KEY || '').trim(),
  brevoSenderEmail: (process.env.BREVO_SENDER_EMAIL || '').trim(),
  brevoSenderName: (process.env.BREVO_SENDER_NAME || 'ระบบจัดตารางสอนอัตโนมัติ').trim(),
  passwordResetTtlMin: Number(process.env.PASSWORD_RESET_TTL_MIN || 30),
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  pythonBin: detectPythonBin(),
  solverScriptPath: path.join(BACKEND_ROOT, 'worker', 'solve.py'),
  solverTimeLimitSec: Number(process.env.SOLVER_TIME_LIMIT_SEC || (isProd ? 180 : 60)),
  solverNumWorkers: Number(process.env.SOLVER_NUM_WORKERS || (isProd ? 1 : 4)),
  solverMaxConcurrent: Math.max(1, Number(process.env.SOLVER_MAX_CONCURRENT || 1)),
  selfRegister: process.env.SELF_REGISTER !== 'false',
}
