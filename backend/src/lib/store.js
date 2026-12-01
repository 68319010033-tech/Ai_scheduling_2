import crypto from 'node:crypto'
import fs from 'node:fs'
import { config } from '../config.js'
import { normalizeRulesMap, rulesMapToEnabledList } from './rules.js'

function clone(val) {
  return val === undefined ? undefined : structuredClone(val)
}

function sanitizeForRtdb(val) {
  if (val === undefined) return null
  if (val === null || typeof val !== 'object') return val
  if (Array.isArray(val)) return val.map((item) => sanitizeForRtdb(item))
  const out = {}
  for (const [k, v] of Object.entries(val)) {
    if (v !== undefined) {
      out[k] = sanitizeForRtdb(v)
    }
  }
  return out
}

class MemoryStore {
  constructor() {
    this.adapter = 'memory'
    this.users = new Map() // id -> user
    this.usersByEmail = new Map() // emailLower -> id
    this.resetTokens = new Map() // tokenHash -> record
    this.datasets = new Map() // id -> dataset
    this.solveJobs = new Map() // id -> job
    this.idempotency = new Map() // `${ownerId}:${key}` -> jobId
    this.schedules = new Map() // id -> schedule
  }

  async ping() {
    return { ok: true, adapter: 'memory' }
  }

  async createUser({ name, email, passwordHash = null, googleId = null, picture = null, authProvider = 'local' }) {
    const emailLower = email.trim().toLowerCase()
    if (this.usersByEmail.has(emailLower)) return null
    const user = {
      id: `usr_${crypto.randomUUID()}`,
      name: name.trim(),
      email: emailLower,
      passwordHash,
      googleId,
      picture,
      authProvider,
      createdAt: new Date().toISOString(),
    }
    this.users.set(user.id, user)
    this.usersByEmail.set(emailLower, user.id)
    return clone(user)
  }

  async linkUserGoogle(userId, { googleId, picture = null }) {
    const user = this.users.get(userId)
    if (!user) return null
    user.googleId = googleId
    if (picture) user.picture = picture
    user.updatedAt = new Date().toISOString()
    return clone(user)
  }

  async findUserByEmail(email) {
    const id = this.usersByEmail.get(String(email || '').trim().toLowerCase())
    return id ? clone(this.users.get(id)) : null
  }

  async findUserById(id) {
    return this.users.has(id) ? clone(this.users.get(id)) : null
  }

  async updateUserPassword(userId, passwordHash) {
    const user = this.users.get(userId)
    if (!user) return false
    user.passwordHash = passwordHash
    user.updatedAt = new Date().toISOString()
    return true
  }

  async createPasswordResetToken({ userId, tokenHash, expiresAt }) {
    const record = {
      userId,
      tokenHash,
      expiresAt,
      used: false,
      createdAt: new Date().toISOString(),
    }
    this.resetTokens.set(tokenHash, record)
    return clone(record)
  }

  async getPasswordResetToken(tokenHash) {
    return this.resetTokens.has(tokenHash) ? clone(this.resetTokens.get(tokenHash)) : null
  }

  async markPasswordResetTokenUsed(tokenHash) {
    const record = this.resetTokens.get(tokenHash)
    if (!record) return false
    record.used = true
    record.usedAt = new Date().toISOString()
    return true
  }

  async saveDataset(dataset) {
    const copy = clone(dataset)
    this.datasets.set(copy.id, copy)
    return clone(copy)
  }

  async getDataset(id) {
    return this.datasets.has(id) ? clone(this.datasets.get(id)) : null
  }

  async listDatasetsByOwner(ownerId) {
    return Array.from(this.datasets.values())
      .filter((d) => d.ownerId === ownerId && d.saved && !d.deletedFromSaved)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .map(clone)
  }

  async saveSolveJob(job) {
    const copy = clone(job)
    this.solveJobs.set(copy.id, copy)
    return clone(copy)
  }

  async getSolveJob(id) {
    return this.solveJobs.has(id) ? clone(this.solveJobs.get(id)) : null
  }

  async getIdempotentJobId(ownerId, key) {
    return this.idempotency.get(`${ownerId}:${key}`) || null
  }

  async setIdempotentJobId(ownerId, key, jobId) {
    this.idempotency.set(`${ownerId}:${key}`, jobId)
  }

  async saveSchedule(schedule) {
    const copy = clone(schedule)
    this.schedules.set(copy.id, copy)
    return clone(copy)
  }

  async getSchedule(id) {
    return this.schedules.has(id) ? clone(this.schedules.get(id)) : null
  }

  async listSchedulesByOwner(ownerId) {
    return Array.from(this.schedules.values())
      .filter((s) => s.ownerId === ownerId && s.saved)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .map(clone)
  }
}

class FirebaseRtdbStore {
  constructor(db) {
    this.adapter = 'firebase'
    this.db = db
  }

  async ping() {
    const ref = this.db.ref('_health/ping')
    const ts = new Date().toISOString()
    await ref.set({ ts })
    const snap = await ref.once('value')
    return { ok: snap.exists(), adapter: 'firebase', ts: snap.val()?.ts }
  }

  // Firebase RTDB strips empty arrays/objects; restore defaults on read.
  deserializeDataset(raw) {
    if (!raw) return null
    const copy = clone(raw)
    copy.tables = copy.tables || {}
    for (const key of ['teacher', 'teach', 'student_group', 'register', 'subject', 'room', 'timeslot']) {
      if (!Array.isArray(copy.tables[key])) copy.tables[key] = []
    }
    copy.cleaningLog = Array.isArray(copy.cleaningLog) ? copy.cleaningLog : []
    copy.suggestions = Array.isArray(copy.suggestions) ? copy.suggestions : []
    copy.issues = Array.isArray(copy.issues) ? copy.issues : []
    copy.homeroomOptions = Array.isArray(copy.homeroomOptions) ? copy.homeroomOptions : []
    copy.sharedCandidates = Array.isArray(copy.sharedCandidates) ? copy.sharedCandidates : []
    copy.decisions = copy.decisions || { advisorMap: {}, shared: {} }
    copy.decisions.advisorMap = copy.decisions.advisorMap || {}
    copy.decisions.shared = copy.decisions.shared || {}
    return copy
  }

  // Firebase RTDB forbids `.` in keys — convert rule maps to arrays when persisting.
  serializeJob(job) {
    const copy = clone(job)
    if (copy.rules && !Array.isArray(copy.rules)) {
      copy.enabledRuleIds = rulesMapToEnabledList(copy.rules)
      delete copy.rules
    }
    return copy
  }

  deserializeJob(raw) {
    if (!raw) return null
    const copy = clone(raw)
    if (!copy.rules) {
      copy.rules = normalizeRulesMap(copy.enabledRuleIds || [])
    }
    return copy
  }

  serializeSchedule(schedule) {
    const copy = clone(schedule)
    if (copy.rules && !Array.isArray(copy.rules)) {
      copy.enabledRuleIds = rulesMapToEnabledList(copy.rules)
      delete copy.rules
    }
    return copy
  }

  deserializeSchedule(raw) {
    if (!raw) return null
    const copy = clone(raw)
    if (!copy.rules) {
      copy.rules = normalizeRulesMap(copy.enabledRuleIds || [])
    }
    copy.rows = Array.isArray(copy.rows) ? copy.rows : []
    copy.events = Array.isArray(copy.events) ? copy.events : []
    copy.latePeriodNotices = Array.isArray(copy.latePeriodNotices) ? copy.latePeriodNotices : []
    return copy
  }

  async createUser({ name, email, passwordHash = null, googleId = null, picture = null, authProvider = 'local' }) {
    const emailLower = email.trim().toLowerCase()
    const existing = await this.findUserByEmail(emailLower)
    if (existing) return null
    const user = {
      id: `usr_${crypto.randomUUID()}`,
      name: name.trim(),
      email: emailLower,
      passwordHash,
      googleId,
      picture,
      authProvider,
      createdAt: new Date().toISOString(),
    }
    await this.db.ref(`users/${user.id}`).set(sanitizeForRtdb(user))
    return clone(user)
  }

  async linkUserGoogle(userId, { googleId, picture = null }) {
    const ref = this.db.ref(`users/${userId}`)
    const snap = await ref.once('value')
    if (!snap.exists()) return null
    const patch = { googleId, updatedAt: new Date().toISOString() }
    if (picture) patch.picture = picture
    await ref.update(sanitizeForRtdb(patch))
    const updated = await ref.once('value')
    return clone(updated.val())
  }

  async findUserByEmail(email) {
    const emailLower = String(email || '').trim().toLowerCase()
    const snap = await this.db
      .ref('users')
      .orderByChild('email')
      .equalTo(emailLower)
      .once('value')
    const val = snap.val()
    if (!val) return null
    const firstKey = Object.keys(val)[0]
    return clone(val[firstKey])
  }

  async findUserById(id) {
    const snap = await this.db.ref(`users/${id}`).once('value')
    return snap.exists() ? clone(snap.val()) : null
  }

  async updateUserPassword(userId, passwordHash) {
    const ref = this.db.ref(`users/${userId}`)
    const snap = await ref.once('value')
    if (!snap.exists()) return false
    await ref.update({ passwordHash, updatedAt: new Date().toISOString() })
    return true
  }

  async createPasswordResetToken({ userId, tokenHash, expiresAt }) {
    const record = {
      userId,
      tokenHash,
      expiresAt,
      used: false,
      createdAt: new Date().toISOString(),
    }
    await this.db.ref(`passwordResetTokens/${tokenHash}`).set(record)
    return clone(record)
  }

  async getPasswordResetToken(tokenHash) {
    const snap = await this.db.ref(`passwordResetTokens/${tokenHash}`).once('value')
    return snap.exists() ? clone(snap.val()) : null
  }

  async markPasswordResetTokenUsed(tokenHash) {
    const ref = this.db.ref(`passwordResetTokens/${tokenHash}`)
    const snap = await ref.once('value')
    if (!snap.exists()) return false
    await ref.update({ used: true, usedAt: new Date().toISOString() })
    return true
  }

  async saveDataset(dataset) {
    const copy = clone(dataset)
    await this.db.ref(`datasets/${copy.id}`).set(sanitizeForRtdb(copy))
    return clone(copy)
  }

  async getDataset(id) {
    const snap = await this.db.ref(`datasets/${id}`).once('value')
    return snap.exists() ? this.deserializeDataset(snap.val()) : null
  }

  async listDatasetsByOwner(ownerId) {
    const snap = await this.db
      .ref('datasets')
      .orderByChild('ownerId')
      .equalTo(ownerId)
      .once('value')
    const val = snap.val() || {}
    return Object.values(val)
      .filter((d) => d.saved && !d.deletedFromSaved)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .map((d) => this.deserializeDataset(d))
  }

  async saveSolveJob(job) {
    await this.db.ref(`solveJobs/${job.id}`).set(sanitizeForRtdb(this.serializeJob(job)))
    return clone(job)
  }

  async getSolveJob(id) {
    const snap = await this.db.ref(`solveJobs/${id}`).once('value')
    return snap.exists() ? this.deserializeJob(snap.val()) : null
  }

  async getIdempotentJobId(ownerId, key) {
    const safeKey = Buffer.from(`${ownerId}:${key}`).toString('base64url')
    const snap = await this.db.ref(`idempotency/${safeKey}`).once('value')
    return snap.exists() ? snap.val() : null
  }

  async setIdempotentJobId(ownerId, key, jobId) {
    const safeKey = Buffer.from(`${ownerId}:${key}`).toString('base64url')
    await this.db.ref(`idempotency/${safeKey}`).set(jobId)
  }

  async saveSchedule(schedule) {
    await this.db.ref(`schedules/${schedule.id}`).set(sanitizeForRtdb(this.serializeSchedule(schedule)))
    return clone(schedule)
  }

  async getSchedule(id) {
    const snap = await this.db.ref(`schedules/${id}`).once('value')
    return snap.exists() ? this.deserializeSchedule(snap.val()) : null
  }

  async listSchedulesByOwner(ownerId) {
    const snap = await this.db
      .ref('schedules')
      .orderByChild('ownerId')
      .equalTo(ownerId)
      .once('value')
    const val = snap.val() || {}
    return Object.values(val)
      .filter((s) => s.saved)
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .map((s) => this.deserializeSchedule(s))
  }
}

export async function createStore() {
  if (config.dbAdapter === 'firebase') {
    if (!config.firebaseDatabaseUrl) {
      throw new Error('FIREBASE_DATABASE_URL is required when DB_ADAPTER=firebase')
    }
    const { cert, getApps, initializeApp, applicationDefault } = await import('firebase-admin/app')
    const { getDatabase } = await import('firebase-admin/database')

    if (getApps().length === 0) {
      let credential
      if (config.firebaseServiceAccountJson) {
        credential = cert(JSON.parse(config.firebaseServiceAccountJson))
      } else if (config.firebaseServiceAccountPath) {
        if (!fs.existsSync(config.firebaseServiceAccountPath)) {
          throw new Error(
            `Firebase service account file not found at FIREBASE_SERVICE_ACCOUNT_PATH: ${config.firebaseServiceAccountPath}`
          )
        }
        const serviceAccount = JSON.parse(
          fs.readFileSync(config.firebaseServiceAccountPath, 'utf8')
        )
        credential = cert(serviceAccount)
      } else {
        credential = applicationDefault()
      }

      initializeApp({
        credential,
        databaseURL: config.firebaseDatabaseUrl,
      })
    }
    return new FirebaseRtdbStore(getDatabase())
  }
  return new MemoryStore()
}
