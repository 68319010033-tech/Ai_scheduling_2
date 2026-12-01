import crypto from 'node:crypto'
import { Router } from 'express'
import { AppError } from '../lib/errors.js'
import { requireAuth } from '../middleware/auth.js'
import {
  TABLE_SCHEMAS,
  TABLE_TYPES,
  analyzeTables,
  applyConfirmedSuggestions,
  cleanAndAnalyzeTables,
  previewRawTables,
} from '../lib/cleansing.js'

function assertOwnership(dataset, userId) {
  if (!dataset || dataset.ownerId !== userId) {
    throw new AppError(404, 'DATASET_NOT_FOUND', 'ไม่พบชุดข้อมูลที่ต้องการหรือคุณไม่มีสิทธิ์เข้าถึง')
  }
}

function summarizeDataset(ds) {
  return {
    datasetId: ds.id,
    id: ds.id,
    name: ds.name || null,
    saved: Boolean(ds.saved),
    version: ds.version,
    counts: ds.counts,
    issues: ds.issues,
    hasBlockingIssues: ds.hasBlockingIssues,
    reviewStatus: ds.reviewStatus || (ds.hasBlockingIssues ? 'issues_found' : 'passed'),
    outstandingSuggestions: (ds.suggestions || []).filter((s) => s.status === 'pending').length,
    homeroomOptions: ds.homeroomOptions,
    sharedCandidates: ds.sharedCandidates,
    decisions: ds.decisions,
    createdAt: ds.createdAt,
    updatedAt: ds.updatedAt,
  }
}

export function createDatasetsRouter(store) {
  const router = Router()
  router.use(requireAuth(store))

  // POST /api/datasets/import (supports mode: 'auto' | 'preview')
  router.post('/import', async (req, res, next) => {
    try {
      const files = req.body?.files
      const mode = String(req.body?.mode || 'auto').toLowerCase()
      if (!Array.isArray(files) || files.length === 0) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณาส่งรายการไฟล์ข้อมูล (files) อย่างน้อย 1 ไฟล์')
      }

      const result = mode === 'preview' ? previewRawTables(files) : cleanAndAnalyzeTables(files)
      const now = new Date().toISOString()
      const dataset = {
        id: `ds_${crypto.randomUUID()}`,
        ownerId: req.user.id,
        name: null,
        saved: false,
        deletedFromSaved: false,
        version: 1,
        rawFiles: files,
        tables: result.tables,
        cleaningLog: result.cleaningLog,
        suggestions: result.suggestions || [],
        reviewStatus: result.reviewStatus,
        counts: result.counts,
        issues: result.issues,
        hasBlockingIssues: result.hasBlockingIssues,
        homeroomOptions: result.homeroomOptions,
        sharedCandidates: result.sharedCandidates,
        decisions: {
          advisorMap: Object.fromEntries(
            result.homeroomOptions
              .filter((o) => o.suggested_teacher_id)
              .map((o) => [o.group_id, o.suggested_teacher_id])
          ),
          shared: {},
        },
        createdAt: now,
        updatedAt: now,
      }

      await store.saveDataset(dataset)

      return res.status(201).json({
        datasetId: dataset.id,
        version: dataset.version,
        mode,
        reviewStatus: dataset.reviewStatus,
        counts: dataset.counts,
        cleansing: {
          totalChanges: dataset.cleaningLog.length,
          log: dataset.cleaningLog,
        },
        suggestions: dataset.suggestions,
        outstandingCount: dataset.suggestions.filter((s) => s.status === 'pending').length,
        issues: dataset.issues,
        hasBlockingIssues: dataset.hasBlockingIssues,
        homeroomOptions: dataset.homeroomOptions,
        sharedCandidates: dataset.sharedCandidates,
        decisions: dataset.decisions,
      })
    } catch (err) {
      return next(err)
    }
  })

  // POST /api/datasets/:id/suggestions/apply
  router.post('/:id/suggestions/apply', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)

      const { datasetVersion, suggestionIds } = req.body || {}
      if (datasetVersion !== undefined && Number(datasetVersion) !== ds.version) {
        throw new AppError(
          409,
          'VERSION_CONFLICT',
          'ชุดข้อมูลมีการเปลี่ยนแปลงเป็นเวอร์ชันใหม่แล้ว กรุณาโหลดข้อมูลล่าสุดก่อนยืนยัน',
          { expectedVersion: ds.version, receivedVersion: datasetVersion }
        )
      }
      if (!Array.isArray(suggestionIds)) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณาส่งรายการ suggestionIds ที่ต้องการยืนยัน')
      }

      const applied = applyConfirmedSuggestions(ds.tables, ds.suggestions || [], suggestionIds)
      ds.cleaningLog = [...(ds.cleaningLog || []), ...applied.appliedLog]
      ds.counts = applied.counts
      ds.issues = applied.issues
      ds.hasBlockingIssues = applied.hasBlockingIssues
      ds.homeroomOptions = applied.homeroomOptions
      ds.sharedCandidates = applied.sharedCandidates
      ds.reviewStatus = applied.reviewStatus
      ds.version += 1
      ds.updatedAt = new Date().toISOString()

      await store.saveDataset(ds)

      res.json({
        datasetId: ds.id,
        version: ds.version,
        reviewStatus: ds.reviewStatus,
        appliedCount: applied.appliedLog.length,
        outstandingCount: applied.outstandingCount,
        suggestions: ds.suggestions,
        counts: ds.counts,
        issues: ds.issues,
        hasBlockingIssues: ds.hasBlockingIssues,
      })
    } catch (err) {
      next(err)
    }
  })

  // GET /api/datasets
  router.get('/', async (req, res, next) => {
    try {
      const list = await store.listDatasetsByOwner(req.user.id)
      res.json({ datasets: list.map(summarizeDataset) })
    } catch (err) {
      next(err)
    }
  })

  // GET /api/datasets/:id
  router.get('/:id', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)
      res.json({
        ...summarizeDataset(ds),
        tables: ds.tables,
        suggestions: ds.suggestions || [],
        sources: Object.fromEntries((ds.rawFiles || []).map(({ type, sourceName, sheet }) => [type, { sourceName, sheet }])),
      })
    } catch (err) {
      next(err)
    }
  })

  // DELETE /api/datasets/:id (removes from saved list while retaining data referenced by schedules)
  router.delete('/:id', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)
      ds.deletedFromSaved = true
      ds.saved = false
      ds.updatedAt = new Date().toISOString()
      await store.saveDataset(ds)
      res.json({ ok: true, datasetId: ds.id })
    } catch (err) {
      next(err)
    }
  })

  // PUT /api/datasets/:id/tables/:type
  router.put('/:id/tables/:type', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)
      const type = String(req.params.type || '').trim().toLowerCase()
      if (!TABLE_SCHEMAS[type]) {
        throw new AppError(400, 'INVALID_TABLE_TYPE', `ไม่รู้จักประเภทตาราง: ${type}`, {
          allowed: TABLE_TYPES,
        })
      }
      const { columns, rows } = req.body || {}
      if (!Array.isArray(rows)) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณาส่งข้อมูล rows ในรูปแบบอาเรย์')
      }

      const cols = Array.isArray(columns) && columns.length ? columns : TABLE_SCHEMAS[type]
      const cleanedRows = rows.map((r) => {
        const obj = {}
        if (Array.isArray(r)) {
          cols.forEach((c, idx) => {
            obj[String(c).trim().toLowerCase()] = r[idx] == null ? '' : String(r[idx]).trim()
          })
        } else if (r && typeof r === 'object') {
          for (const col of TABLE_SCHEMAS[type]) {
            obj[col] = r[col] == null ? '' : String(r[col]).trim()
          }
        }
        return obj
      })

      ds.tables[type] = cleanedRows
      const analysis = analyzeTables(ds.tables)
      Object.assign(ds, analysis)
      ds.version += 1
      ds.updatedAt = new Date().toISOString()
      await store.saveDataset(ds)

      res.json({
        datasetId: ds.id,
        version: ds.version,
        type,
        rows: ds.tables[type],
        counts: ds.counts,
        issues: ds.issues,
        hasBlockingIssues: ds.hasBlockingIssues,
        homeroomOptions: ds.homeroomOptions,
        sharedCandidates: ds.sharedCandidates,
      })
    } catch (err) {
      next(err)
    }
  })

  // POST /api/datasets/:id/validate
  router.post('/:id/validate', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)
      const analysis = analyzeTables(ds.tables)
      Object.assign(ds, analysis)
      ds.updatedAt = new Date().toISOString()
      await store.saveDataset(ds)
      res.json(summarizeDataset(ds))
    } catch (err) {
      next(err)
    }
  })

  // POST /api/datasets/:id/save
  router.post('/:id/save', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)
      const name = String(req.body?.name || '').trim()
      if (!name) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณาระบุชื่อชุดข้อมูลก่อนบันทึก')
      }
      ds.name = name
      ds.saved = true
      ds.deletedFromSaved = false
      ds.updatedAt = new Date().toISOString()
      await store.saveDataset(ds)
      res.json(summarizeDataset(ds))
    } catch (err) {
      next(err)
    }
  })

  // PUT /api/datasets/:id/decisions
  router.put('/:id/decisions', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)
      const { datasetVersion, advisorMap, shared } = req.body || {}
      if (datasetVersion !== undefined && Number(datasetVersion) !== ds.version) {
        throw new AppError(
          409,
          'VERSION_CONFLICT',
          'ชุดข้อมูลมีการแก้ไขเป็นเวอร์ชันใหม่แล้ว กรุณาโหลดข้อมูลล่าสุดก่อนยืนยัน',
          { expectedVersion: ds.version, receivedVersion: datasetVersion }
        )
      }

      if (advisorMap && typeof advisorMap === 'object') {
        const cleanAdvisorMap = {}
        for (const [gid, tid] of Object.entries(advisorMap)) {
          if (tid) cleanAdvisorMap[String(gid)] = String(tid)
        }
        ds.decisions.advisorMap = cleanAdvisorMap
      }
      if (shared && typeof shared === 'object') {
        ds.decisions.shared = shared
      }
      ds.version += 1
      ds.updatedAt = new Date().toISOString()
      await store.saveDataset(ds)

      res.json(summarizeDataset(ds))
    } catch (err) {
      next(err)
    }
  })

  // GET /api/datasets/:id/cleaned/:type
  router.get('/:id/cleaned/:type', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)
      const type = String(req.params.type || '').trim().toLowerCase()
      if (!TABLE_SCHEMAS[type]) {
        throw new AppError(400, 'INVALID_TABLE_TYPE', `ไม่รู้จักประเภทตาราง: ${type}`)
      }
      res.json({
        datasetId: ds.id,
        version: ds.version,
        type,
        columns: TABLE_SCHEMAS[type],
        rows: ds.tables[type] || [],
      })
    } catch (err) {
      next(err)
    }
  })

  // GET /api/datasets/:id/cleaning-log
  router.get('/:id/cleaning-log', async (req, res, next) => {
    try {
      const ds = await store.getDataset(req.params.id)
      assertOwnership(ds, req.user.id)
      res.json({
        datasetId: ds.id,
        version: ds.version,
        log: ds.cleaningLog || [],
      })
    } catch (err) {
      next(err)
    }
  })

  return router
}
