import crypto from 'node:crypto'

export function requestIdMiddleware(req, res, next) {
  const incoming = req.get('x-request-id')
  const id = incoming && incoming.trim() ? incoming.trim() : crypto.randomUUID()
  req.requestId = id
  res.setHeader('X-Request-Id', id)
  next()
}
