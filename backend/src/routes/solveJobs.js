import crypto from 'node:crypto'
import { Router } from 'express'
import { config } from '../config.js'
import { AppError } from '../lib/errors.js'
import { normalizeRulesMap } from '../lib/rules.js'
import { cancelSolverProcess, runSolverJob } from '../lib/solverRunner.js'
import { validateSchedule } from '../lib/validator.js'
import { requireAuth } from '../middleware/auth.js'

export function createSolveJobsRouter(store) {
  const router = Router()
  router.use(requireAuth(store))

  // POST /api/solve-jobs
  router.post('/', async (req, res, next) => {
    try {
      const idempotencyKey = req.get('idempotency-key')?.trim()
      if (idempotencyKey) {
        const existingJobId = await store.getIdempotentJobId(req.user.id, idempotencyKey)
        if (existingJobId) {
          const existingJob = await store.getSolveJob(existingJobId)
          if (existingJob && existingJob.ownerId === req.user.id) {
            return res.status(202).json({
              jobId: existingJob.id,
              status: existingJob.status,
              scheduleId: existingJob.scheduleId || null,
            })
          }
        }
      }

      const { datasetId, datasetVersion, rules, seed = 1, timeLimitSec } = req.body || {}
      if (!datasetId) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณาระบุรหัสชุดข้อมูล (datasetId)')
      }

      const ds = await store.getDataset(String(datasetId))
      if (!ds || ds.ownerId !== req.user.id) {
        throw new AppError(404, 'DATASET_NOT_FOUND', 'ไม่พบชุดข้อมูลที่ต้องการหรือคุณไม่มีสิทธิ์เข้าถึง')
      }

      if (datasetVersion !== undefined && Number(datasetVersion) !== ds.version) {
        throw new AppError(
          409,
          'VERSION_CONFLICT',
          'ชุดข้อมูลมีการอัปเดตเป็นเวอร์ชันใหม่แล้ว กรุณาตรวจสอบข้อมูลล่าสุดก่อนจัดตาราง',
          { expectedVersion: ds.version, receivedVersion: datasetVersion }
        )
      }

      if (ds.hasBlockingIssues) {
        throw new AppError(
          422,
          'POLICY_UNRESOLVED',
          'พบข้อผิดพลาดในข้อมูลที่ต้องแก้ไขก่อนเริ่มจัดตารางสอน',
          { issues: ds.issues.filter((i) => i.severity === 'error') }
        )
      }

      const normalizedRules = normalizeRulesMap(rules)

      if (normalizedRules['class.homeroom']) {
        const advisorMap = ds.decisions?.advisorMap || {}
        const missingGroups = (ds.tables.student_group || [])
          .filter((g) => !advisorMap[g.group_id])
          .map((g) => g.group_id)
        if (missingGroups.length > 0) {
          throw new AppError(
            422,
            'POLICY_UNRESOLVED',
            'เปิดใช้เงื่อนไขโฮมรูมแต่ยังมีกลุ่มเรียนที่ไม่ได้ระบุครูที่ปรึกษา',
            { missingAdvisorGroups: missingGroups }
          )
        }
      }

      const now = new Date().toISOString()
      const job = {
        id: `job_${crypto.randomUUID()}`,
        ownerId: req.user.id,
        datasetId: ds.id,
        datasetVersion: ds.version,
        seed: Number(seed) || 1,
        rules: normalizedRules,
        status: 'queued',
        solverStatus: null,
        scheduleId: null,
        elapsedMs: null,
        error: null,
        diagnosis: null,
        createdAt: now,
        updatedAt: now,
      }

      await store.saveSolveJob(job)
      if (idempotencyKey) {
        await store.setIdempotentJobId(req.user.id, idempotencyKey, job.id)
      }

      // Execute CP-SAT solver asynchronously via FIFO queue (1 concurrent worker on Render Free)
      setImmediate(async () => {
        try {
          const solverResult = await runSolverJob({
            jobId: job.id,
            onStart: async () => {
              const current = await store.getSolveJob(job.id)
              if (!current || current.status === 'cancelled') return
              current.status = 'running'
              current.updatedAt = new Date().toISOString()
              await store.saveSolveJob(current)
            },
            payload: {
              tables: ds.tables,
              decisions: ds.decisions || {},
              rules: normalizedRules,
              seed: job.seed,
              timeLimitSec: Number(timeLimitSec || config.solverTimeLimitSec),
              numWorkers: config.solverNumWorkers,
            },
          })

          const afterRun = await store.getSolveJob(job.id)
          if (!afterRun || afterRun.status === 'cancelled' || solverResult.status === 'CANCELLED') {
            if (afterRun) {
              afterRun.status = 'cancelled'
              afterRun.solverStatus = 'CANCELLED'
              afterRun.elapsedMs = solverResult.elapsedMs
              afterRun.updatedAt = new Date().toISOString()
              await store.saveSolveJob(afterRun)
            }
            return
          }

          afterRun.solverStatus = solverResult.status
          afterRun.elapsedMs = solverResult.elapsedMs
          afterRun.diagnosis = solverResult.diagnosis || null

          if (solverResult.status === 'OPTIMAL' || solverResult.status === 'FEASIBLE') {
            const validation = validateSchedule({
              tables: ds.tables,
              rows: solverResult.rows,
              decisions: ds.decisions || {},
              rules: normalizedRules,
            })

            const scheduleId = `sch_${crypto.randomUUID()}`
            const finishedAt = new Date().toISOString()
            const schedule = {
              id: scheduleId,
              ownerId: job.ownerId,
              datasetId: ds.id,
              datasetVersion: ds.version,
              jobId: job.id,
              name: null,
              saved: false,
              seed: job.seed,
              rules: normalizedRules,
              advisorMap: ds.decisions?.advisorMap || {},
              solverStatus: solverResult.status,
              elapsedMs: solverResult.elapsedMs,
              rows: solverResult.rows || [],
              events: solverResult.events || [],
              latePeriodNotices: solverResult.latePeriodNotices || [],
              analytics: solverResult.analytics || null,
              validation,
              createdAt: finishedAt,
              updatedAt: finishedAt,
            }
            await store.saveSchedule(schedule)

            afterRun.status = 'succeeded'
            afterRun.scheduleId = scheduleId
            afterRun.updatedAt = finishedAt
            await store.saveSolveJob(afterRun)
          } else {
            afterRun.status = 'failed'
            afterRun.error = {
              code: solverResult.status === 'INFEASIBLE' ? 'SOLVER_INFEASIBLE' : 'SOLVER_UNKNOWN',
              message:
                solverResult.diagnosis ||
                (solverResult.status === 'INFEASIBLE'
                  ? 'ไม่พบตารางสอนที่เป็นไปได้ภายใต้เงื่อนไขที่เลือก'
                  : 'หมดเวลาการค้นหาก่อนพบคำตอบที่ยืนยันได้'),
            }
            afterRun.updatedAt = new Date().toISOString()
            await store.saveSolveJob(afterRun)
          }
        } catch (err) {
          const failed = await store.getSolveJob(job.id)
          if (failed && failed.status !== 'cancelled') {
            failed.status = 'failed'
            failed.solverStatus = 'ERROR'
            failed.error = {
              code: 'SOLVER_ERROR',
              message: err.message || 'เกิดข้อผิดพลาดระหว่างการจัดตารางสอน',
            }
            failed.updatedAt = new Date().toISOString()
            await store.saveSolveJob(failed)
          }
        }
      })

      return res.status(202).json({
        jobId: job.id,
        status: job.status,
      })
    } catch (err) {
      return next(err)
    }
  })

  // GET /api/solve-jobs/:id
  router.get('/:id', async (req, res, next) => {
    try {
      const job = await store.getSolveJob(req.params.id)
      if (!job || job.ownerId !== req.user.id) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'ไม่พบงานจัดตารางสอนที่ต้องการ')
      }
      res.json({
        jobId: job.id,
        datasetId: job.datasetId,
        datasetVersion: job.datasetVersion,
        seed: job.seed,
        rules: job.rules,
        status: job.status,
        solverStatus: job.solverStatus,
        scheduleId: job.scheduleId,
        elapsedMs: job.elapsedMs,
        diagnosis: job.diagnosis,
        error: job.error,
        createdAt: job.createdAt,
        updatedAt: job.updatedAt,
      })
    } catch (err) {
      next(err)
    }
  })

  // POST /api/solve-jobs/:id/cancel
  router.post('/:id/cancel', async (req, res, next) => {
    try {
      const job = await store.getSolveJob(req.params.id)
      if (!job || job.ownerId !== req.user.id) {
        throw new AppError(404, 'JOB_NOT_FOUND', 'ไม่พบงานจัดตารางสอนที่ต้องการ')
      }
      if (job.status === 'queued' || job.status === 'running') {
        cancelSolverProcess(job.id)
        job.status = 'cancelled'
        job.solverStatus = 'CANCELLED'
        job.updatedAt = new Date().toISOString()
        await store.saveSolveJob(job)
      }
      res.json({
        jobId: job.id,
        status: job.status,
      })
    } catch (err) {
      next(err)
    }
  })

  return router
}
