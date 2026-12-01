import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import cookieParser from 'cookie-parser'
import { config, BACKEND_ROOT } from './config.js'
import { createStore } from './lib/store.js'
import { AppError, sendError } from './lib/errors.js'
import { requestIdMiddleware } from './middleware/requestId.js'
import { corsMiddleware, originCheckMiddleware } from './middleware/auth.js'
import { createHealthRouter } from './routes/health.js'
import { createAuthRouter } from './routes/auth.js'
import { createRulesRouter } from './routes/rules.js'
import { createDatasetsRouter } from './routes/datasets.js'
import { createSolveJobsRouter } from './routes/solveJobs.js'
import { createSchedulesRouter } from './routes/schedules.js'

export async function createApp(
  customStore = null,
  customMailer = undefined,
  customGoogleVerifier = undefined
) {
  const store = customStore || (await createStore())
  const app = express()

  app.set('trust proxy', 1)
  app.use(requestIdMiddleware)
  app.use(express.json({ limit: '15mb' }))
  app.use(cookieParser())
  app.use('/api', corsMiddleware)
  app.use('/api', originCheckMiddleware)

  app.use('/api/health', createHealthRouter())
  app.use('/api/auth', createAuthRouter(store, customMailer, customGoogleVerifier))
  app.use('/api/rules', createRulesRouter())
  app.use('/api/datasets', createDatasetsRouter(store))
  app.use('/api/solve-jobs', createSolveJobsRouter(store))
  app.use('/api/schedules', createSchedulesRouter(store))

  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'ไม่พบเส้นทาง API ที่เรียกใช้งาน'))
  })

  const frontendDist = path.resolve(BACKEND_ROOT, '../frontend/dist')
  app.use(express.static(frontendDist, {
    setHeaders(res, filePath) {
      if (path.extname(filePath) === '.html') {
        res.setHeader('Cache-Control', 'no-store')
      }
    },
  }))
  app.use('/assets', (_req, res) => {
    res.set('Cache-Control', 'no-store').status(404).type('text/plain').send('Asset not found')
  })
  app.get('/{*page}', (req, res, next) => {
    if (path.extname(req.path)) return next()
    res.sendFile('index.html', { root: frontendDist, headers: { 'Cache-Control': 'no-store' } }, (error) => {
      if (error?.status === 404) return next()
      if (error) next(error)
    })
  })

  app.use((err, req, res, _next) => {
    if (!(err instanceof AppError)) {
      console.error(`[${req.requestId || 'no-req-id'}] Unhandled error:`, err)
    }
    sendError(res, err, req.requestId)
  })

  return { app, store }
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isDirectRun) {
  const { app } = await createApp()
  app.listen(config.port, () => {
    console.log(
      `AI Scheduling Backend listening on http://localhost:${config.port} (db=${config.dbAdapter}, python=${config.pythonBin})`
    )
  })
}
