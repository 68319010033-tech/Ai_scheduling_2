import { Router } from 'express'
import { AppError } from '../lib/errors.js'
import { validateSchedule } from '../lib/validator.js'
import { requireAuth } from '../middleware/auth.js'

function csvEscape(val) {
  const s = val == null ? '' : String(val)
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

function assertOwnership(schedule, userId) {
  if (!schedule || schedule.ownerId !== userId) {
    throw new AppError(404, 'SCHEDULE_NOT_FOUND', 'ไม่พบตารางสอนที่ต้องการหรือคุณไม่มีสิทธิ์เข้าถึง')
  }
}

export function createSchedulesRouter(store) {
  const router = Router()
  router.use(requireAuth(store))

  // GET /api/schedules
  router.get('/', async (req, res, next) => {
    try {
      const list = await store.listSchedulesByOwner(req.user.id)
      res.json({
        schedules: list.map((s) => ({
          scheduleId: s.id,
          id: s.id,
          name: s.name,
          datasetId: s.datasetId,
          datasetVersion: s.datasetVersion,
          seed: s.seed,
          rules: s.rules,
          solverStatus: s.solverStatus,
          elapsedMs: s.elapsedMs,
          valid: s.validation?.valid ?? null,
          rowCount: (s.rows || []).length,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        })),
      })
    } catch (err) {
      next(err)
    }
  })

  // GET /api/schedules/:id
  router.get('/:id', async (req, res, next) => {
    try {
      const schedule = await store.getSchedule(req.params.id)
      assertOwnership(schedule, req.user.id)
      res.json({
        scheduleId: schedule.id,
        ...schedule,
      })
    } catch (err) {
      next(err)
    }
  })

  // POST /api/schedules/:id/validate
  router.post('/:id/validate', async (req, res, next) => {
    try {
      const schedule = await store.getSchedule(req.params.id)
      assertOwnership(schedule, req.user.id)
      const ds = await store.getDataset(schedule.datasetId)
      if (!ds) {
        throw new AppError(404, 'DATASET_NOT_FOUND', 'ไม่พบชุดข้อมูลต้นทางสำหรับตรวจสอบตารางสอน')
      }

      const validation = validateSchedule({
        tables: ds.tables,
        rows: schedule.rows,
        decisions: ds.decisions || {},
        rules: schedule.rules,
      })

      schedule.validation = validation
      schedule.updatedAt = new Date().toISOString()
      await store.saveSchedule(schedule)

      res.json({
        scheduleId: schedule.id,
        ...validation,
      })
    } catch (err) {
      next(err)
    }
  })

  // POST /api/schedules/:id/save
  router.post('/:id/save', async (req, res, next) => {
    try {
      const schedule = await store.getSchedule(req.params.id)
      assertOwnership(schedule, req.user.id)
      const name = String(req.body?.name || '').trim()
      if (!name) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณาระบุชื่อตารางสอนก่อนบันทึก')
      }
      schedule.name = name
      schedule.saved = true
      schedule.updatedAt = new Date().toISOString()
      await store.saveSchedule(schedule)

      res.json({
        scheduleId: schedule.id,
        id: schedule.id,
        name: schedule.name,
        saved: true,
        updatedAt: schedule.updatedAt,
      })
    } catch (err) {
      next(err)
    }
  })

  // GET /api/schedules/:id/export?format=csv|report
  router.get('/:id/export', async (req, res, next) => {
    try {
      const schedule = await store.getSchedule(req.params.id)
      assertOwnership(schedule, req.user.id)
      const format = String(req.query.format || 'csv').toLowerCase()

      if (format === 'csv') {
        // Required header order from CLAUDE-backend.md:
        // group_id,timeslot_id,subject_id,teacher_id,room_id
        const lines = ['group_id,timeslot_id,subject_id,teacher_id,room_id']
        for (const r of schedule.rows || []) {
          lines.push(
            [
              csvEscape(r.group_id),
              csvEscape(r.timeslot_id),
              csvEscape(r.subject_id),
              csvEscape(r.teacher_id),
              csvEscape(r.room_id ?? ''),
            ].join(',')
          )
        }
        res.setHeader('Content-Type', 'text/csv; charset=utf-8')
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="schedule-${schedule.id}.csv"`
        )
        return res.send(`\uFEFF${lines.join('\n')}\n`)
      }

      if (format === 'report') {
        return res.json({
          scheduleId: schedule.id,
          name: schedule.name,
          datasetId: schedule.datasetId,
          datasetVersion: schedule.datasetVersion,
          seed: schedule.seed,
          rules: schedule.rules,
          solverStatus: schedule.solverStatus,
          elapsedMs: schedule.elapsedMs,
          totalRows: (schedule.rows || []).length,
          latePeriodNotices: schedule.latePeriodNotices || [],
          analytics: schedule.analytics || null,
          validation: schedule.validation,
          exportedAt: new Date().toISOString(),
        })
      }

      throw new AppError(400, 'INVALID_FORMAT', 'รองรับเฉพาะรูปแบบ csv หรือ report เท่านั้น')
    } catch (err) {
      next(err)
    }
  })

  return router
}
