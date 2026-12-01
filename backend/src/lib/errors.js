export class AppError extends Error {
  constructor(status, code, message, details = null) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export function sendError(res, err, requestId = null) {
  const status = err instanceof AppError ? err.status : 500
  const code = err instanceof AppError ? err.code : 'INTERNAL_ERROR'
  const message =
    err instanceof AppError
      ? err.message
      : 'เกิดข้อผิดพลาดภายในระบบ กรุณาลองใหม่อีกครั้ง'
  const payload = {
    error: {
      code,
      message,
      ...(err instanceof AppError && err.details ? { details: err.details } : {}),
      ...(requestId ? { requestId } : {}),
    },
  }
  return res.status(status).json(payload)
}
