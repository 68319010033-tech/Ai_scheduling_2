import test from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { createApp } from '../src/server.js'
import { buildSampleFiles } from './fixtures.js'

function createClient(baseUrl) {
  let cookieHeader = ''

  async function request(method, path, body = undefined, extraHeaders = {}) {
    const headers = {
      Origin: 'http://localhost:5173',
      ...extraHeaders,
    }
    if (cookieHeader) headers.Cookie = cookieHeader
    if (body !== undefined) headers['Content-Type'] = 'application/json'

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
    if (setCookies.length > 0) {
      const jar = new Map()
      if (cookieHeader) {
        for (const pair of cookieHeader.split('; ')) {
          const [k, ...rest] = pair.split('=')
          if (k) jar.set(k, rest.join('='))
        }
      }
      for (const sc of setCookies) {
        const [nv] = sc.split(';')
        const [k, ...rest] = nv.split('=')
        if (k) {
          const v = rest.join('=')
          if (v === '') jar.delete(k)
          else jar.set(k, v)
        }
      }
      cookieHeader = Array.from(jar.entries())
        .map(([k, v]) => `${k}=${v}`)
        .join('; ')
    }

    const contentType = res.headers.get('content-type') || ''
    const data = contentType.includes('application/json') ? await res.json() : await res.text()
    return { status: res.status, data, headers: res.headers }
  }

  return { request }
}

test('End-to-end backend API workflow: auth, ownership, import, solve, validate, CSV export', async () => {
  const { app, store } = await createApp()
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    const userA = createClient(baseUrl)
    const userB = createClient(baseUrl)

    // 1. Health & auth config
    const health = await userA.request('GET', '/api/health')
    assert.equal(health.status, 200)
    assert.deepEqual(health.data, { ok: true })

    const authCfg = await userA.request('GET', '/api/auth/config')
    assert.equal(authCfg.status, 200)
    assert.equal(authCfg.data.selfRegister, true)

    // 2. Register two accounts
    const regA = await userA.request('POST', '/api/auth/register', {
      name: 'ผู้ใช้งาน ก',
      email: 'usera@example.com',
      password: 'password123',
    })
    assert.equal(regA.status, 201)
    assert.equal(regA.data.user.email, 'usera@example.com')

    const regB = await userB.request('POST', '/api/auth/register', {
      name: 'ผู้ใช้งาน ข',
      email: 'userb@example.com',
      password: 'password123',
    })
    assert.equal(regB.status, 201)

    // 3. Import dataset as User A
    const imp = await userA.request('POST', '/api/datasets/import', {
      files: buildSampleFiles(),
    })
    assert.equal(imp.status, 201)
    assert.equal(imp.data.version, 1)
    assert.equal(imp.data.counts.teach, 4) // 1 duplicate removed
    assert.ok(imp.data.cleansing.totalChanges >= 4) // whitespace + float .0 + duplicate
    const datasetId = imp.data.datasetId

    // Ownership isolation: User B cannot read User A's dataset
    const forbiddenDs = await userB.request('GET', `/api/datasets/${datasetId}`)
    assert.equal(forbiddenDs.status, 404)

    // 4. Save dataset & update decisions
    const savedDs = await userA.request('POST', `/api/datasets/${datasetId}/save`, {
      name: 'ชุดข้อมูลทดสอบ 1',
    })
    assert.equal(savedDs.status, 200)
    assert.equal(savedDs.data.saved, true)

    // Stale version conflict check
    const conflict = await userA.request('PUT', `/api/datasets/${datasetId}/decisions`, {
      datasetVersion: 99,
      advisorMap: { G1: 'T01', G2: 'T02' },
    })
    assert.equal(conflict.status, 409)
    assert.equal(conflict.data.error.code, 'VERSION_CONFLICT')

    const dec = await userA.request('PUT', `/api/datasets/${datasetId}/decisions`, {
      datasetVersion: 1,
      advisorMap: { G1: 'T01', G2: 'T02' },
      shared: { '30000-2002': [['G1', 'G2']] },
    })
    assert.equal(dec.status, 200)
    assert.equal(dec.data.version, 2)

    // 5. Create solve job with Idempotency-Key
    const idemKey = crypto.randomUUID()
    const solveReq = {
      datasetId,
      datasetVersion: 2,
      rules: {
        'room.type_match': true,
        'teacher.leader_meeting': true,
        'class.homeroom': true,
        'time.activity_lock': true,
        'class.shared_groups': true,
      },
      seed: 1,
    }
    const job1 = await userA.request('POST', '/api/solve-jobs', solveReq, {
      'Idempotency-Key': idemKey,
    })
    assert.equal(job1.status, 202)
    assert.ok(job1.data.jobId)

    const job1Retry = await userA.request('POST', '/api/solve-jobs', solveReq, {
      'Idempotency-Key': idemKey,
    })
    assert.equal(job1Retry.status, 202)
    assert.equal(job1Retry.data.jobId, job1.data.jobId)

    // Poll until finished
    let jobState = null
    for (let i = 0; i < 80; i++) {
      const poll = await userA.request('GET', `/api/solve-jobs/${job1.data.jobId}`)
      assert.equal(poll.status, 200)
      jobState = poll.data
      if (['succeeded', 'failed', 'cancelled'].includes(jobState.status)) break
      await new Promise((r) => setTimeout(r, 150))
    }
    assert.equal(jobState.status, 'succeeded', JSON.stringify(jobState))
    assert.ok(jobState.scheduleId)

    // Reassign advisors for the next solve; existing timetables retain their own.
    const schedulePath = `/api/schedules/${jobState.scheduleId}`
    const original = await store.getSchedule(jobState.scheduleId)
    assert.deepEqual(original.advisorMap, { G1: 'T01', G2: 'T02' })
    const changed = await userA.request('PUT', `/api/datasets/${datasetId}/decisions`, {
      datasetVersion: 2, advisorMap: { G1: 'T02', G2: 'T01' },
    })
    assert.equal(changed.status, 200)
    const course = original.events.find(e => e.kind !== 'homeroom')
    const move = { action: 'move', blockId: course.block_id, timeslotIds: course.timeslot_ids }
    const preview = await userA.request('POST', schedulePath + '/edit', { ...move, dryRun: true })
    assert.equal(preview.data.validation.valid, true)

    // Simulate a schedule generated before snapshots were stored.
    delete original.advisorMap
    await store.saveSchedule(original)
    const savedMove = await userA.request('POST', schedulePath + '/edit', move)
    assert.equal(savedMove.data.validation.valid, true)
    const homeroom = original.events.find(e => e.kind === 'homeroom' && e.group_ids.includes('G1'))
    const wrongTeacher = await userA.request('POST', schedulePath + '/edit', {
      action: 'move', blockId: homeroom.block_id, teacherId: 'T02', dryRun: true,
    })
    assert.equal(wrongTeacher.data.validation.rules.find(r => r.id === 'class.homeroom').passed, false)

    // 6. Validate, save, and export schedule
    const val = await userA.request('POST', `/api/schedules/${jobState.scheduleId}/validate`)
    assert.equal(val.status, 200)
    assert.equal(val.data.valid, true)

    const saveSch = await userA.request('POST', `/api/schedules/${jobState.scheduleId}/save`, {
      name: 'ตารางสอนหลัก',
    })
    assert.equal(saveSch.status, 200)

    // Ownership isolation: User B cannot access schedule
    const forbiddenSch = await userB.request('GET', `/api/schedules/${jobState.scheduleId}`)
    assert.equal(forbiddenSch.status, 404)

    // CSV Export header check
    const csvRes = await userA.request('GET', `/api/schedules/${jobState.scheduleId}/export?format=csv`)
    assert.equal(csvRes.status, 200)
    const firstLine = csvRes.data.replace(/^\uFEFF/, '').split('\n')[0].trim()
    assert.equal(firstLine, 'group_id,timeslot_id,subject_id,teacher_id,room_id')

    // Removing dataset from saved list still permits opening saved schedule
    const delDs = await userA.request('DELETE', `/api/datasets/${datasetId}`)
    assert.equal(delDs.status, 200)
    const listDs = await userA.request('GET', '/api/datasets')
    assert.equal(listDs.data.datasets.length, 0)
    const reopenSch = await userA.request('GET', `/api/schedules/${jobState.scheduleId}`)
    assert.equal(reopenSch.status, 200)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('Password reset flow: uniform response, single-use token, expired token, new password login', async () => {
  const sentEmails = []
  const mockMailer = {
    isConfigured: () => true,
    async sendPasswordResetEmail(msg) {
      sentEmails.push(msg)
      return { sent: true, messageId: 'mock-msg-1' }
    },
  }

  const { app, store } = await createApp(null, mockMailer)
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    const client = createClient(baseUrl)

    // Auth config should advertise passwordResetEnabled: true
    const cfg = await client.request('GET', '/api/auth/config')
    assert.equal(cfg.data.passwordResetEnabled, true)

    // Register user
    const reg = await client.request('POST', '/api/auth/register', {
      name: 'ครูทดสอบ รีเซ็ต',
      email: 'reset@example.com',
      password: 'oldpassword123',
    })
    assert.equal(reg.status, 201)

    // Unknown email returns the exact same 200 acknowledgement without sending email
    const unknownRes = await client.request('POST', '/api/auth/forgot-password', {
      email: 'nobody@example.com',
    })
    assert.equal(unknownRes.status, 200)
    assert.equal(unknownRes.data.ok, true)
    assert.equal(sentEmails.length, 0)

    // Known email returns the exact same 200 acknowledgement and sends reset email
    const knownRes = await client.request('POST', '/api/auth/forgot-password', {
      email: 'reset@example.com',
    })
    assert.equal(knownRes.status, 200)
    assert.equal(knownRes.data.message, unknownRes.data.message)
    assert.equal(sentEmails.length, 1)

    const tokenUrl = new URL(sentEmails[0].resetUrl)
    const rawToken = tokenUrl.searchParams.get('token')
    assert.ok(rawToken)

    // Reset password with valid token
    const resetOk = await client.request('POST', '/api/auth/reset-password', {
      token: rawToken,
      password: 'newpassword456',
    })
    assert.equal(resetOk.status, 200)
    assert.equal(resetOk.data.ok, true)

    // Reusing the same token must fail
    const reuseFail = await client.request('POST', '/api/auth/reset-password', {
      token: rawToken,
      password: 'anotherpassword789',
    })
    assert.equal(reuseFail.status, 400)
    assert.equal(reuseFail.data.error.code, 'INVALID_OR_EXPIRED_TOKEN')

    // Expired token must fail
    const expiredRaw = 'expired-token-sample'
    const expiredHash = crypto.createHash('sha256').update(expiredRaw).digest('hex')
    await store.createPasswordResetToken({
      userId: reg.data.user.id,
      tokenHash: expiredHash,
      expiresAt: new Date(Date.now() - 60_000).toISOString(),
    })
    const expiredFail = await client.request('POST', '/api/auth/reset-password', {
      token: expiredRaw,
      password: 'anotherpassword789',
    })
    assert.equal(expiredFail.status, 400)
    assert.equal(expiredFail.data.error.code, 'INVALID_OR_EXPIRED_TOKEN')

    // Old password rejected, new password accepted
    const oldLogin = await client.request('POST', '/api/auth/login', {
      email: 'reset@example.com',
      password: 'oldpassword123',
    })
    assert.equal(oldLogin.status, 401)

    const newLogin = await client.request('POST', '/api/auth/login', {
      email: 'reset@example.com',
      password: 'newpassword456',
    })
    assert.equal(newLogin.status, 200)
    assert.equal(newLogin.data.user.email, 'reset@example.com')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('Preview & Apply cleaning API preserves raw values and applies only confirmed suggestions', async () => {
  const { app } = await createApp()
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    const client = createClient(baseUrl)
    await client.request('POST', '/api/auth/register', {
      name: 'ผู้ตรวจข้อมูล',
      email: 'preview@example.com',
      password: 'password123',
    })

    // Import in preview mode: raw values must stay untouched
    const prev = await client.request('POST', '/api/datasets/import', {
      mode: 'preview',
      files: buildSampleFiles(),
    })
    assert.equal(prev.status, 201)
    assert.equal(prev.data.mode, 'preview')
    assert.equal(prev.data.reviewStatus, 'issues_found')
    assert.equal(prev.data.counts.teach, 5) // duplicate NOT yet removed
    assert.ok(prev.data.outstandingCount >= 4)

    const datasetId = prev.data.datasetId
    const trimSug = prev.data.suggestions.find((s) => s.action === 'trim' && s.table === 'teacher')
    const dupSug = prev.data.suggestions.find((s) => s.action === 'remove_duplicate')
    assert.ok(trimSug && dupSug)

    // Verify raw value is preserved before applying
    const before = await client.request('GET', `/api/datasets/${datasetId}`)
    assert.equal(before.data.tables.teacher[0].teacher_name, 'ครูสมชาย ใจดี ')

    // Apply ONLY the teacher trim suggestion (unrelated duplicate must remain pending)
    const applyOne = await client.request('POST', `/api/datasets/${datasetId}/suggestions/apply`, {
      datasetVersion: 1,
      suggestionIds: [trimSug.id],
    })
    assert.equal(applyOne.status, 200)
    assert.equal(applyOne.data.version, 2)
    assert.equal(applyOne.data.appliedCount, 1)
    assert.equal(applyOne.data.counts.teach, 5) // duplicate still untouched

    const afterOne = await client.request('GET', `/api/datasets/${datasetId}`)
    assert.equal(afterOne.data.tables.teacher[0].teacher_name, 'ครูสมชาย ใจดี')

    // Stale version conflict
    const stale = await client.request('POST', `/api/datasets/${datasetId}/suggestions/apply`, {
      datasetVersion: 1,
      suggestionIds: [dupSug.id],
    })
    assert.equal(stale.status, 409)
    assert.equal(stale.data.error.code, 'VERSION_CONFLICT')

    // Now apply the duplicate removal
    const applyDup = await client.request('POST', `/api/datasets/${datasetId}/suggestions/apply`, {
      datasetVersion: 2,
      suggestionIds: [dupSug.id],
    })
    assert.equal(applyDup.status, 200)
    assert.equal(applyDup.data.counts.teach, 4)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('Google Sign-In flow: server-side verification, signup, linking, invalid token, password guard', async () => {
  const mockGoogle = {
    isConfigured: () => true,
    getClientId: () => 'test-google-client-id.apps.googleusercontent.com',
    async verifyIdToken(token) {
      if (token === 'valid-new-user-token') {
        return {
          googleId: 'goog_123',
          email: 'newgmail@gmail.com',
          name: 'ผู้ใช้ กูเกิล',
          picture: 'https://example.com/avatar.png',
        }
      }
      if (token === 'valid-existing-user-token') {
        return {
          googleId: 'goog_456',
          email: 'existing@gmail.com',
          name: 'ผู้ใช้เดิม',
          picture: null,
        }
      }
      throw new Error('Invalid token')
    },
  }

  const { app } = await createApp(null, undefined, mockGoogle)
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    const client = createClient(baseUrl)

    // Config exposes googleEnabled and googleClientId
    const cfg = await client.request('GET', '/api/auth/config')
    assert.equal(cfg.data.googleEnabled, true)
    assert.equal(cfg.data.googleClientId, 'test-google-client-id.apps.googleusercontent.com')

    // Invalid token rejected with 401
    const bad = await client.request('POST', '/api/auth/google', { credential: 'bad-token' })
    assert.equal(bad.status, 401)
    assert.equal(bad.data.error.code, 'INVALID_GOOGLE_TOKEN')

    // New user Google signup -> 201 + session cookie works on /auth/me
    const signup = await client.request('POST', '/api/auth/google', {
      credential: 'valid-new-user-token',
    })
    assert.equal(signup.status, 201)
    assert.equal(signup.data.isNew, true)
    assert.equal(signup.data.user.email, 'newgmail@gmail.com')

    const me = await client.request('GET', '/api/auth/me')
    assert.equal(me.status, 200)
    assert.equal(me.data.user.email, 'newgmail@gmail.com')

    // Google-only user attempting password login gets helpful Thai error
    const pwAttempt = await client.request('POST', '/api/auth/login', {
      email: 'newgmail@gmail.com',
      password: 'somepassword',
    })
    assert.equal(pwAttempt.status, 401)
    assert.equal(pwAttempt.data.error.code, 'GOOGLE_ACCOUNT_ONLY')

    // Existing email/password user can sign in with Google and link their account
    const client2 = createClient(baseUrl)
    await client2.request('POST', '/api/auth/register', {
      name: 'ผู้ใช้เดิม',
      email: 'existing@gmail.com',
      password: 'password123',
    })
    const linked = await client2.request('POST', '/api/auth/google', {
      credential: 'valid-existing-user-token',
    })
    assert.equal(linked.status, 200)
    assert.equal(linked.data.isNew, false)
    assert.equal(linked.data.user.email, 'existing@gmail.com')
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})

test('Manual schedule editing: available-slots, split to 1-period block, move, swap, delete, dryRun', async () => {
  const { app } = await createApp()
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s))
  })
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  try {
    const client = createClient(baseUrl)
    await client.request('POST', '/api/auth/register', {
      name: 'ผู้แก้ไขตาราง',
      email: 'editor@example.com',
      password: 'password123',
    })

    const imp = await client.request('POST', '/api/datasets/import', {
      files: buildSampleFiles(),
    })
    const datasetId = imp.data.datasetId

    const jobRes = await client.request(
      'POST',
      '/api/solve-jobs',
      { datasetId, datasetVersion: 1, rules: {}, seed: 1 },
      { 'Idempotency-Key': crypto.randomUUID() }
    )
    let jobState = null
    for (let i = 0; i < 80; i++) {
      const poll = await client.request('GET', `/api/solve-jobs/${jobRes.data.jobId}`)
      jobState = poll.data
      if (['succeeded', 'failed', 'cancelled'].includes(jobState.status)) break
      await new Promise((r) => setTimeout(r, 150))
    }
    assert.equal(jobState.status, 'succeeded')
    const scheduleId = jobState.scheduleId

    const sch = (await client.request('GET', `/api/schedules/${scheduleId}`)).data
    const threePeriodBlock = sch.events.find((e) => e.timeslot_ids.length === 3)
    const twoPeriodBlocks = sch.events.filter((e) => e.timeslot_ids.length === 2)
    assert.ok(threePeriodBlock && twoPeriodBlocks.length >= 2)

    // 1. Find available 1-period slots for splitting the 3-period block
    const avail1 = await client.request('POST', `/api/schedules/${scheduleId}/available-slots`, {
      blockId: threePeriodBlock.block_id,
      length: 1,
    })
    assert.equal(avail1.status, 200)
    assert.ok(avail1.data.totalOptions > 0)
    const targetOneSlot = avail1.data.options.find(
      (o) => !threePeriodBlock.timeslot_ids.includes(o.timeslot_ids[0])
    )
    assert.ok(targetOneSlot)

    // 2. Split 3-period block into 2 + 1 (1-period block!) and place the 1-period cut directly into targetOneSlot
    const splitRes = await client.request('POST', `/api/schedules/${scheduleId}/edit`, {
      action: 'split',
      blockId: threePeriodBlock.block_id,
      cutAt: 2,
      targetTimeslotIds: targetOneSlot.timeslot_ids,
      targetRoomId: targetOneSlot.availableRooms[0],
    })
    assert.equal(splitRes.status, 200)
    assert.equal(splitRes.data.saved, true)
    assert.equal(splitRes.data.affectedBlockIds.length, 2)
    assert.equal(splitRes.data.validation.valid, true)
    const cutOneBlock = splitRes.data.events.find(
      (e) => e.block_id === splitRes.data.affectedBlockIds[1]
    )
    assert.equal(cutOneBlock.timeslot_ids.length, 1)

    // 3. Move with dryRun: true should NOT persist (re-query available-slots for the new 1-period cut block)
    const availCut = await client.request('POST', `/api/schedules/${scheduleId}/available-slots`, {
      blockId: cutOneBlock.block_id,
    })
    const anotherSlot = availCut.data.options.find(
      (o) =>
        o.timeslot_ids[0] !== targetOneSlot.timeslot_ids[0] &&
        o.day !== threePeriodBlock.day
    )
    assert.ok(anotherSlot)
    const dryMove = await client.request('POST', `/api/schedules/${scheduleId}/edit`, {
      action: 'move',
      dryRun: true,
      blockId: cutOneBlock.block_id,
      timeslotIds: anotherSlot.timeslot_ids,
      roomId: anotherSlot.availableRooms[0],
    })
    assert.equal(dryMove.status, 200)
    assert.equal(dryMove.data.saved, false)
    const afterDry = (await client.request('GET', `/api/schedules/${scheduleId}`)).data
    const persistedCut = afterDry.events.find((e) => e.block_id === cutOneBlock.block_id)
    assert.deepEqual(persistedCut.timeslot_ids, targetOneSlot.timeslot_ids)

    // 4. Move with dryRun: false persists
    const realMove = await client.request('POST', `/api/schedules/${scheduleId}/edit`, {
      action: 'move',
      requireValid: true,
      blockId: cutOneBlock.block_id,
      timeslotIds: anotherSlot.timeslot_ids,
      roomId: anotherSlot.availableRooms[0],
    })
    assert.equal(realMove.status, 200)
    assert.equal(realMove.data.saved, true)
    assert.equal(realMove.data.validation.valid, true)

    // 5. Swap two 2-period blocks
    const swapRes = await client.request('POST', `/api/schedules/${scheduleId}/edit`, {
      action: 'swap',
      blockIdA: twoPeriodBlocks[0].block_id,
      blockIdB: twoPeriodBlocks[1].block_id,
    })
    assert.equal(swapRes.status, 200)
    assert.equal(swapRes.data.affectedBlockIds.length, 2)

    // 5b. Split a 2-period block in place (1 + 1) then merge them back into 1 block of 2 periods
    const mergeTarget = swapRes.data.events.find((e) => e.timeslot_ids.length === 2)
    const splitInPlace = await client.request('POST', `/api/schedules/${scheduleId}/edit`, {
      action: 'split',
      blockId: mergeTarget.block_id,
      cutAt: 1,
    })
    assert.equal(splitInPlace.status, 200)
    const [mPartA, mPartB] = splitInPlace.data.affectedBlockIds
    const mergeRes = await client.request('POST', `/api/schedules/${scheduleId}/edit`, {
      action: 'merge',
      blockIdA: mPartA,
      blockIdB: mPartB,
    })
    assert.equal(mergeRes.status, 200)
    assert.equal(mergeRes.data.saved, true)
    assert.equal(mergeRes.data.affectedBlockIds.length, 1)
    const mergedBlock = mergeRes.data.events.find(
      (e) => e.block_id === mergeRes.data.affectedBlockIds[0]
    )
    assert.equal(mergedBlock.timeslot_ids.length, 2)
    assert.equal(mergedBlock.room_id, mergeTarget.room_id)

    // A drop can validate and persist in one request. Invalid edits never overwrite the schedule.
    const guarded = await client.request('POST', `/api/schedules/${scheduleId}/edit`, {
      action: 'delete', blockId: cutOneBlock.block_id, requireValid: true,
    })
    assert.equal(guarded.status, 422)
    const unchanged = await client.request('GET', `/api/schedules/${scheduleId}`)
    assert.deepEqual(unchanged.data.events, mergeRes.data.events)

    // 6. Delete the 1-period cut block -> validator flags missing workload cleanly
    const delRes = await client.request('POST', `/api/schedules/${scheduleId}/edit`, {
      action: 'delete',
      blockId: cutOneBlock.block_id,
    })
    assert.equal(delRes.status, 200)
    assert.equal(delRes.data.validation.valid, false)
    const wlRule = delRes.data.validation.rules.find((r) => r.id === 'baseline.workload_complete')
    assert.equal(wlRule.passed, false)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
