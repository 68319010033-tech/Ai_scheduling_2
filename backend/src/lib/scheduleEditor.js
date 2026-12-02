import { isActivitySubject, isWednesday } from './validator.js'
import crypto from 'node:crypto'
import { AppError } from './errors.js'
import { normalizeRulesMap } from './rules.js'

const LEADER_KEYWORDS = ['หัวหน้า', 'ผู้บริหาร', 'รองผู้อำนวยการ', 'ผู้อำนวยการ', 'leader', 'head']

function isLeaderRole(role) {
  const r = String(role || '').toLowerCase()
  return LEADER_KEYWORDS.some((kw) => r.includes(kw))
}

function isTuesday(day) {
  const d = String(day || '').trim().toLowerCase()
  return d === 'tue' || d === 'tuesday' || d === 'อังคาร' || d === 'วันอังคาร' || d === '2'
}

function isTheoryRoom(roomType) {
  const rt = String(roomType || '').trim().toLowerCase()
  return rt === '' || rt.includes('theory') || rt.includes('ทฤษฎี') || rt.includes('บรรยาย') || rt.includes('สามัญ')
}

export function rebuildRowsFromEvents(events) {
  const rows = []
  for (const ev of events || []) {
    for (const tsId of ev.timeslot_ids || []) {
      for (const gid of ev.group_ids || []) {
        rows.push({
          group_id: String(gid),
          timeslot_id: String(tsId),
          subject_id: String(ev.subject_id),
          teacher_id: ev.teacher_id ? String(ev.teacher_id) : null,
          room_id: ev.room_id ?? null,
          room_label: ev.room_label ?? (ev.room_id ?? 'ไม่ระบุห้อง'),
          event_id: String(ev.event_id),
          block_id: String(ev.block_id),
          kind: ev.kind || 'course',
        })
      }
    }
  }
  return rows
}

export function recomputeScheduleMeta(tables, events, rows) {
  const timeslots = tables.timeslot || []
  const teachers = tables.teacher || []
  const groups = tables.student_group || []
  const rooms = tables.room || []

  const tsById = new Map(timeslots.map((ts) => [String(ts.timeslot_id), ts]))
  const teachersById = new Map(teachers.map((t) => [String(t.teacher_id), t]))
  const groupsById = new Map(groups.map((g) => [String(g.group_id), g]))

  const nonLunchSlots = timeslots.filter((ts) => Number(ts.period) !== 5)
  const p1To10Cap = nonLunchSlots.filter((ts) => Number(ts.period) <= 10).length
  const totalAvailSlots = nonLunchSlots.length

  const groupRows = new Map()
  for (const r of rows) {
    if (!groupRows.has(r.group_id)) groupRows.set(r.group_id, [])
    groupRows.get(r.group_id).push(r)
  }

  const latePeriodNotices = []
  for (const [gid, grp] of groupsById.entries()) {
    const gRows = groupRows.get(gid) || []
    if (!gRows.length) continue
    const periodsUsed = gRows.map((r) => Number(tsById.get(String(r.timeslot_id))?.period || 0))
    const p11Count = periodsUsed.filter((p) => p === 11).length
    const p12Count = periodsUsed.filter((p) => p === 12).length
    if (p11Count === 0 && p12Count === 0) continue

    const totalP = gRows.length
    const gName = String(grp.group_name || gid)
    const maxP = Math.max(...periodsUsed)
    const exceeds = totalP > p1To10Cap

    const reasonCode = exceeds ? 'EXCEEDS_P10_WEEKLY_CAPACITY' : 'AVOID_CONFLICT_OR_CONTIGUOUS_BLOCK'
    const message = exceeds
      ? `กลุ่มเรียน ${gid} (${gName}) มีภาระเรียนรวม ${totalP} คาบ/สัปดาห์ ซึ่งเกินความจุของคาบ 1–10 (${p1To10Cap} คาบ/สัปดาห์ หลังหักพักกลางวันคาบ 5) ระบบจึงจัดลงคาบ 11 จำนวน ${p11Count} คาบ${p12Count > 0 ? ` และคาบ 12 จำนวน ${p12Count} คาบ` : ' โดยแต่ละวันยังคงเรียนไม่เกิน 10 คาบ/วัน'}`
      : `กลุ่มเรียน ${gid} (${gName}) ใช้คาบ 11 จำนวน ${p11Count} คาบ${p12Count > 0 ? ` และคาบ 12 จำนวน ${p12Count} คาบ` : ''} เพื่อหลีกเลี่ยงการชนกันของครูผู้สอน/ห้องเรียน และคงคาบเรียนต่อเนื่องไม่ให้คร่อมพักกลางวันคาบ 5`

    latePeriodNotices.push({
      group_id: gid,
      group_name: gName,
      totalPeriods: totalP,
      p1to10Capacity: p1To10Cap,
      p11Count,
      p12Count,
      maxPeriodUsed: maxP,
      reasonCode,
      message,
    })
  }

  const totalRows = rows.length
  const p11Rows = rows.filter((r) => Number(tsById.get(String(r.timeslot_id))?.period) === 11).length
  const p12Rows = rows.filter((r) => Number(tsById.get(String(r.timeslot_id))?.period) === 12).length
  const withinP10Percent =
    totalRows > 0 ? Math.round(((totalRows - p11Rows - p12Rows) / totalRows) * 1000) / 10 : 100.0

  const lunchBridgedBlocks = (events || []).filter(
    (ev) => ev.periods?.length && Math.min(...ev.periods) <= 4 && Math.max(...ev.periods) >= 6
  ).length

  const occupiedRoomSlots = new Set()
  const teacherLoads = new Map()
  for (const ev of events || []) {
    const len = (ev.timeslot_ids || []).length
    if (ev.room_id) {
      for (const sId of ev.timeslot_ids || []) occupiedRoomSlots.add(`${ev.room_id}::${sId}`)
    }
    if (ev.teacher_id) {
      teacherLoads.set(ev.teacher_id, (teacherLoads.get(ev.teacher_id) || 0) + len)
    }
  }
  const totalRoomSlots = rooms.length * totalAvailSlots
  const roomUtilizationPercent =
    totalRoomSlots > 0 ? Math.round((occupiedRoomSlots.size / totalRoomSlots) * 1000) / 10 : 0.0

  let teacherLoad = {
    activeTeachers: 0,
    minPeriods: 0,
    avgPeriods: 0,
    maxPeriods: 0,
    busiestTeacherId: null,
    busiestTeacherName: null,
  }
  if (teacherLoads.size > 0) {
    let busiestTid = null
    let maxP = -1
    let minP = Infinity
    let sumP = 0
    for (const [tid, cnt] of teacherLoads.entries()) {
      sumP += cnt
      if (cnt < minP) minP = cnt
      if (cnt > maxP) {
        maxP = cnt
        busiestTid = tid
      }
    }
    teacherLoad = {
      activeTeachers: teacherLoads.size,
      minPeriods: minP,
      avgPeriods: Math.round((sumP / teacherLoads.size) * 10) / 10,
      maxPeriods: maxP,
      busiestTeacherId: busiestTid,
      busiestTeacherName: String(teachersById.get(busiestTid)?.teacher_name || busiestTid),
    }
  }

  // Group internal gaps (non-lunch slots strictly between first and last class of each day)
  const slotsByDay = new Map()
  for (const ts of nonLunchSlots) {
    if (!slotsByDay.has(ts.day)) slotsByDay.set(ts.day, [])
    slotsByDay.get(ts.day).push(ts)
  }
  const tsDayPos = new Map()
  for (const [day, list] of slotsByDay.entries()) {
    list.sort((a, b) => Number(a.period) - Number(b.period))
    list.forEach((ts, pos) => tsDayPos.set(String(ts.timeslot_id), { day, pos }))
  }
  let totalInternalGaps = 0
  for (const gRows of groupRows.values()) {
    const byDay = new Map()
    for (const r of gRows) {
      const dp = tsDayPos.get(String(r.timeslot_id))
      if (!dp) continue
      if (!byDay.has(dp.day)) byDay.set(dp.day, [])
      byDay.get(dp.day).push(dp.pos)
    }
    for (const positions of byDay.values()) {
      if (positions.length >= 2) {
        const span = Math.max(...positions) - Math.min(...positions) + 1
        totalInternalGaps += Math.max(0, span - new Set(positions).size)
      }
    }
  }

  return {
    latePeriodNotices,
    analytics: {
      totalRows,
      totalBlocks: (events || []).length,
      withinP10Percent,
      p11Rows,
      p12Rows,
      lunchBridgedBlocks,
      roomUtilizationPercent,
      teacherLoad,
      groupGaps: {
        totalInternalGaps,
        avgGapsPerGroup: Math.round((totalInternalGaps / Math.max(1, groupRows.size)) * 10) / 10,
      },
    },
  }
}

function resolveTimeslotList(tables, timeslotIds) {
  const tsById = new Map((tables.timeslot || []).map((ts) => [String(ts.timeslot_id), ts]))
  if (!Array.isArray(timeslotIds) || timeslotIds.length === 0) {
    throw new AppError(400, 'INVALID_INPUT', 'กรุณาระบุช่วงเวลา (timeslotIds) อย่างน้อย 1 คาบ')
  }
  const resolved = timeslotIds.map((id) => {
    const ts = tsById.get(String(id))
    if (!ts) {
      throw new AppError(400, 'INVALID_TIMESLOT', `ไม่พบรหัสช่วงเวลา: ${id}`)
    }
    return ts
  })
  resolved.sort((a, b) => Number(a.period) - Number(b.period))
  return {
    day: String(resolved[0].day),
    timeslot_ids: resolved.map((t) => String(t.timeslot_id)),
    periods: resolved.map((t) => Number(t.period)),
  }
}

export function applyScheduleEdit({ schedule, tables, action, payload = {} }) {
  const events = structuredClone(schedule.events || [])
  const act = String(action || '').toLowerCase()

  const findBlockIdx = (id) =>
    events.findIndex((e) => String(e.block_id) === String(id) || String(e.event_id) === String(id))

  let affectedBlockIds = []

  if (act === 'move' || act === 'update') {
    const blockId = payload.blockId || payload.block_id || payload.eventId || payload.event_id
    const idx = findBlockIdx(blockId)
    if (idx === -1) {
      throw new AppError(404, 'BLOCK_NOT_FOUND', `ไม่พบคาบเรียนที่ต้องการแก้ไข (${blockId})`)
    }
    const blk = events[idx]
    const rawTs = payload.timeslotIds || payload.timeslot_ids
    if (rawTs !== undefined) {
      if (!Array.isArray(rawTs) || rawTs.length !== blk.timeslot_ids.length) {
        throw new AppError(
          400,
          'PERIOD_LENGTH_MISMATCH',
          `คาบเรียนนี้มี ${blk.timeslot_ids.length} คาบ กรุณาเลือกช่วงเวลาให้ครบ ${blk.timeslot_ids.length} คาบ (หรือใช้คำสั่งตัดคาบ split ก่อน)`
        )
      }
      const resolved = resolveTimeslotList(tables, rawTs)
      blk.day = resolved.day
      blk.timeslot_ids = resolved.timeslot_ids
      blk.periods = resolved.periods
    }
    if (payload.roomId !== undefined || payload.room_id !== undefined) {
      const nextRoom = payload.roomId !== undefined ? payload.roomId : payload.room_id
      blk.room_id = nextRoom ? String(nextRoom) : null
      blk.room_label =
        blk.room_id ||
        (blk.kind === 'homeroom' ? 'กิจกรรมโฮมรูม (ไม่ระบุห้อง)' : 'กิจกรรมพัฒนาผู้เรียน (ไม่ระบุห้อง)')
    }
    if (payload.teacherId !== undefined || payload.teacher_id !== undefined) {
      const nextTeacher = payload.teacherId !== undefined ? payload.teacherId : payload.teacher_id
      if (!nextTeacher) {
        throw new AppError(400, 'INVALID_INPUT', 'กรุณาระบุรหัสครูผู้สอน')
      }
      blk.teacher_id = String(nextTeacher)
    }
    affectedBlockIds = [blk.block_id]
  } else if (act === 'swap') {
    const idA = payload.blockIdA || payload.block_id_a
    const idB = payload.blockIdB || payload.block_id_b
    const idxA = findBlockIdx(idA)
    const idxB = findBlockIdx(idB)
    if (idxA === -1 || idxB === -1) {
      throw new AppError(404, 'BLOCK_NOT_FOUND', 'ไม่พบคาบเรียนที่ต้องการสลับตำแหน่ง')
    }
    if (idxA === idxB) {
      throw new AppError(400, 'INVALID_INPUT', 'กรุณาเลือกคาบเรียนที่แตกต่างกันเพื่อสลับตำแหน่ง')
    }
    const blkA = events[idxA]
    const blkB = events[idxB]
    if (blkA.timeslot_ids.length !== blkB.timeslot_ids.length) {
      throw new AppError(
        400,
        'SWAP_LENGTH_MISMATCH',
        `ไม่สามารถสลับคาบที่มีจำนวนคาบต่างกัน (${blkA.timeslot_ids.length} คาบ กับ ${blkB.timeslot_ids.length} คาบ) กรุณาใช้คำสั่งตัดคาบ (split) ก่อน`
      )
    }
    const tmpDay = blkA.day
    const tmpIds = blkA.timeslot_ids
    const tmpPeriods = blkA.periods
    blkA.day = blkB.day
    blkA.timeslot_ids = blkB.timeslot_ids
    blkA.periods = blkB.periods
    blkB.day = tmpDay
    blkB.timeslot_ids = tmpIds
    blkB.periods = tmpPeriods
    affectedBlockIds = [blkA.block_id, blkB.block_id]
  } else if (act === 'split' || act === 'cut') {
    const blockId = payload.blockId || payload.block_id || payload.eventId || payload.event_id
    const idx = findBlockIdx(blockId)
    if (idx === -1) {
      throw new AppError(404, 'BLOCK_NOT_FOUND', `ไม่พบคาบเรียนที่ต้องการตัดแบ่ง (${blockId})`)
    }
    const blk = events[idx]
    const totalLen = blk.timeslot_ids.length
    if (totalLen < 2) {
      throw new AppError(400, 'CANNOT_SPLIT_SINGLE', 'คาบเรียนนี้มีเพียง 1 คาบแล้ว ไม่สามารถตัดแบ่งเพิ่มได้')
    }
    const cutAt = Number(payload.cutAt ?? payload.cut_at ?? totalLen - 1)
    if (!Number.isInteger(cutAt) || cutAt < 1 || cutAt >= totalLen) {
      throw new AppError(
        400,
        'INVALID_CUT_POSITION',
        `ตำแหน่งการตัด (cutAt) ต้องอยู่ระหว่าง 1 ถึง ${totalLen - 1}`
      )
    }

    const suffix = crypto.randomUUID().slice(0, 6)
    const partA = {
      ...structuredClone(blk),
      block_id: `${blk.block_id}_a_${suffix}`,
      timeslot_ids: blk.timeslot_ids.slice(0, cutAt),
      periods: blk.periods.slice(0, cutAt),
    }
    const partB = {
      ...structuredClone(blk),
      block_id: `${blk.block_id}_b_${suffix}`,
      timeslot_ids: blk.timeslot_ids.slice(cutAt),
      periods: blk.periods.slice(cutAt),
    }

    // Optionally move the cut piece (partB) directly into targetTimeslotIds
    const targetTs = payload.targetTimeslotIds || payload.target_timeslot_ids
    if (targetTs !== undefined) {
      if (!Array.isArray(targetTs) || targetTs.length !== partB.timeslot_ids.length) {
        throw new AppError(
          400,
          'PERIOD_LENGTH_MISMATCH',
          `ส่วนที่ตัดออกมี ${partB.timeslot_ids.length} คาบ กรุณาระบุช่วงเวลาปลายทางให้ครบ ${partB.timeslot_ids.length} คาบ`
        )
      }
      const resolved = resolveTimeslotList(tables, targetTs)
      partB.day = resolved.day
      partB.timeslot_ids = resolved.timeslot_ids
      partB.periods = resolved.periods
    }
    if (payload.targetRoomId !== undefined || payload.target_room_id !== undefined) {
      const nextRoom = payload.targetRoomId !== undefined ? payload.targetRoomId : payload.target_room_id
      partB.room_id = nextRoom ? String(nextRoom) : null
      partB.room_label = partB.room_id || blk.room_label
    }

    events.splice(idx, 1, partA, partB)
    affectedBlockIds = [partA.block_id, partB.block_id]
  } else if (act === 'merge') {
    const rawIds = Array.isArray(payload.blockIds || payload.block_ids)
      ? payload.blockIds || payload.block_ids
      : [payload.blockIdA || payload.block_id_a, payload.blockIdB || payload.block_id_b].filter(Boolean)

    const uniqueIds = [...new Set(rawIds.map(String))]
    if (uniqueIds.length < 2) {
      throw new AppError(400, 'INVALID_INPUT', 'กรุณาเลือกคาบเรียนอย่างน้อย 2 บล็อกเพื่อรวมเข้าด้วยกัน')
    }

    const indices = uniqueIds.map((id) => findBlockIdx(id))
    if (indices.some((i) => i === -1)) {
      throw new AppError(404, 'BLOCK_NOT_FOUND', 'ไม่พบคาบเรียนที่ต้องการรวมเข้าด้วยกัน')
    }

    const selected = indices.map((i) => events[i])
    const first = selected[0]
    const normGroups = (g) => [...(g || [])].map(String).sort().join(',')

    for (const blk of selected.slice(1)) {
      if (String(blk.subject_id) !== String(first.subject_id)) {
        throw new AppError(400, 'MERGE_MISMATCH', 'สามารถรวมได้เฉพาะบล็อกที่เป็นรายวิชาเดียวกันเท่านั้น')
      }
      if (String(blk.teacher_id || '') !== String(first.teacher_id || '')) {
        throw new AppError(400, 'MERGE_MISMATCH', 'สามารถรวมได้เฉพาะบล็อกที่มีครูผู้สอนคนเดียวกันเท่านั้น')
      }
      if (normGroups(blk.group_ids) !== normGroups(first.group_ids)) {
        throw new AppError(400, 'MERGE_MISMATCH', 'สามารถรวมได้เฉพาะบล็อกที่มีกลุ่มเรียนชุดเดียวกันเท่านั้น')
      }
      if (String(blk.day) !== String(first.day)) {
        throw new AppError(400, 'MERGE_MISMATCH', 'สามารถรวมได้เฉพาะบล็อกที่อยู่ในวันเดียวกันเท่านั้น')
      }
    }

    // Sort blocks chronologically and combine timeslots/periods
    selected.sort((a, b) => Math.min(...(a.periods || [0])) - Math.min(...(b.periods || [0])))
    const combinedPairs = []
    for (const blk of selected) {
      for (let k = 0; k < blk.timeslot_ids.length; k++) {
        combinedPairs.push({ tsId: blk.timeslot_ids[k], period: Number(blk.periods[k]) })
      }
    }
    combinedPairs.sort((a, b) => a.period - b.period)

    for (let k = 1; k < combinedPairs.length; k++) {
      const prevP = combinedPairs[k - 1].period
      const curP = combinedPairs[k].period
      if (curP !== prevP + 1 && !(prevP === 4 && curP === 6)) {
        throw new AppError(
          400,
          'MERGE_NOT_CONTIGUOUS',
          'ไม่สามารถรวมได้ เนื่องจากคาบเรียนไม่ได้อยู่ติดกัน (อนุญาตเฉพาะคาบต่อเนื่องหรือคั่นด้วยพักกลางวันคาบ 5)'
        )
      }
    }

    // Adopt the first period's room by default (satisfies First-Period Room Rule)
    const explicitRoom = payload.roomId !== undefined ? payload.roomId : payload.room_id
    const mergedRoomId = explicitRoom !== undefined ? (explicitRoom ? String(explicitRoom) : null) : selected[0].room_id
    const mergedRoomLabel =
      mergedRoomId ||
      (selected[0].kind === 'homeroom'
        ? 'กิจกรรมโฮมรูม (ไม่ระบุห้อง)'
        : 'กิจกรรมพัฒนาผู้เรียน (ไม่ระบุห้อง)')

    const suffix = crypto.randomUUID().slice(0, 6)
    const mergedBlock = {
      ...structuredClone(selected[0]),
      block_id: `${selected[0].event_id}_m_${suffix}`,
      timeslot_ids: combinedPairs.map((p) => p.tsId),
      periods: combinedPairs.map((p) => p.period),
      room_id: mergedRoomId,
      room_label: mergedRoomLabel,
    }

    // Remove all old indices in descending order and insert merged block at the earliest index
    const sortedIndicesDesc = [...new Set(indices)].sort((a, b) => b - a)
    const insertAt = sortedIndicesDesc[sortedIndicesDesc.length - 1]
    for (const i of sortedIndicesDesc) {
      events.splice(i, 1)
    }
    events.splice(insertAt, 0, mergedBlock)
    affectedBlockIds = [mergedBlock.block_id]
  } else if (act === 'delete' || act === 'remove') {
    const blockId = payload.blockId || payload.block_id || payload.eventId || payload.event_id
    const idx = findBlockIdx(blockId)
    if (idx === -1) {
      throw new AppError(404, 'BLOCK_NOT_FOUND', `ไม่พบคาบเรียนที่ต้องการลบ (${blockId})`)
    }
    const [removed] = events.splice(idx, 1)
    affectedBlockIds = [removed.block_id]
  } else {
    throw new AppError(
      400,
      'INVALID_ACTION',
      'รองรับเฉพาะคำสั่ง move, swap, split (cut), merge และ delete เท่านั้น'
    )
  }

  const rows = rebuildRowsFromEvents(events)
  const meta = recomputeScheduleMeta(tables, events, rows)

  return {
    events,
    rows,
    affectedBlockIds,
    ...meta,
  }
}

export function findAvailableSlots({ schedule, tables, blockId, lengthOverride = null }) {
  const events = schedule.events || []
  const blk = events.find(
    (e) => String(e.block_id) === String(blockId) || String(e.event_id) === String(blockId)
  )
  if (!blk) {
    throw new AppError(404, 'BLOCK_NOT_FOUND', `ไม่พบคาบเรียน (${blockId})`)
  }

  const length = lengthOverride ? Number(lengthOverride) : blk.timeslot_ids.length
  if (!Number.isInteger(length) || length < 1) {
    throw new AppError(400, 'INVALID_INPUT', 'จำนวนคาบต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป')
  }

  const enabled = normalizeRulesMap(schedule.rules)
  const teachersById = new Map((tables.teacher || []).map((t) => [String(t.teacher_id), t]))
  const subjectsById = new Map((tables.subject || []).map((s) => [String(s.subject_id), s]))
  const rooms = tables.room || []
  const timeslots = tables.timeslot || []

  // Build occupancy maps excluding the block being moved
  const neighboringRooms = new Map()
  const groupBusy = new Set()
  const teacherBusy = new Set()
  const roomBusy = new Set()
  const groupDayCount = new Map()
  const tsById = new Map(timeslots.map((ts) => [String(ts.timeslot_id), ts]))

  for (const ev of events) {
    if (String(ev.block_id) === String(blk.block_id)) continue
    const sameSeries = ev.teacher_id === blk.teacher_id && ev.subject_id === blk.subject_id &&
      ev.group_ids?.some(id => blk.group_ids.includes(id))
    for (const tsId of ev.timeslot_ids || []) {
      const ts = tsById.get(String(tsId))
      if (ts && sameSeries) {
        const key = `${ts.day}::${Number(ts.period)}`
        if (!neighboringRooms.has(key)) neighboringRooms.set(key, new Set())
        neighboringRooms.get(key).add(ev.room_id ?? null)
      }
      for (const gid of ev.group_ids || []) {
        groupBusy.add(`${gid}::${tsId}`)
        if (ts) {
          const k = `${gid}::${ts.day}`
          groupDayCount.set(k, (groupDayCount.get(k) || 0) + 1)
        }
      }
      if (ev.teacher_id) teacherBusy.add(`${ev.teacher_id}::${tsId}`)
      if (ev.room_id) roomBusy.add(`${ev.room_id}::${tsId}`)
    }
  }

  // Allowed rooms for this block
  const subj = subjectsById.get(String(blk.subject_id))
  const isRoomless = blk.kind === 'homeroom' || blk.room_id === null
  let candidateRooms = rooms.map((r) => String(r.room_id))
  if (!isRoomless && enabled['room.type_match'] && subj) {
    const theory = Number(subj.theory || 0)
    const practice = Number(subj.practice || 0)
    const theoryRooms = rooms.filter((r) => isTheoryRoom(r.room_type)).map((r) => String(r.room_id))
    const labRooms = rooms.filter((r) => !isTheoryRoom(r.room_type)).map((r) => String(r.room_id))
    if (practice === 0 && theory > 0 && theoryRooms.length) candidateRooms = theoryRooms
    else if (theory === 0 && practice > 0 && labRooms.length) candidateRooms = labRooms
  }

  const teacher = teachersById.get(String(blk.teacher_id))
  const isLeader = teacher && isLeaderRole(teacher.role)

  // Group non-lunch timeslots by day
  const slotsByDay = new Map()
  for (const ts of timeslots) {
    if (Number(ts.period) === 5) continue
    if (!slotsByDay.has(ts.day)) slotsByDay.set(ts.day, [])
    slotsByDay.get(ts.day).push(ts)
  }

  const options = []
  const blocked = []
  for (const [day, daySlots] of slotsByDay.entries()) {
    daySlots.sort((a, b) => Number(a.period) - Number(b.period))

    // Check max 10 periods/day for all groups in this block
    const exceedsDaily = (blk.group_ids || []).some(
      (gid) => (groupDayCount.get(`${gid}::${day}`) || 0) + length > 10
    )


    for (let i = 0; i < daySlots.length; i++) {
      const reject = (reason, details) => blocked.push({ timeslot_id: String(daySlots[i].timeslot_id), reason, ...details })
      const chunk = daySlots.slice(i, i + length)
      if (chunk.length < length) { reject('duration'); continue }
      // Allow contiguous or lunch-bridged (P4 -> P6)
      let okSeq = true
      for (let k = 1; k < chunk.length; k++) {
        const prevP = Number(chunk[k - 1].period)
        const curP = Number(chunk[k].period)
        if (curP !== prevP + 1 && !(prevP === 4 && curP === 6)) {
          okSeq = false
          break
        }
      }
      if (!okSeq) { reject('duration'); continue }

      const tsIds = chunk.map((c) => String(c.timeslot_id))
      const periods = chunk.map((c) => Number(c.period))

      // Check group & teacher conflicts
      const hasGroupConflict = tsIds.some((id) =>
        (blk.group_ids || []).some((gid) => groupBusy.has(`${gid}::${id}`))
      )
      if (hasGroupConflict) { reject('group', { timeslot_ids: tsIds }); continue }
      if (enabled['time.activity_lock'] && isActivitySubject(subj) &&
          (!isWednesday(day) || periods.some(p => ![8, 9].includes(p)))) {
        reject('activity')
        continue
      }
      if (enabled['teacher.leader_meeting'] && isLeader && isTuesday(day) && periods.includes(8)) {
        reject('meeting')
        continue
      }

      if (blk.teacher_id && tsIds.some(id => teacherBusy.has(`${blk.teacher_id}::${id}`))) {
        reject('teacher', { timeslot_ids: tsIds })
        continue
      }
      if (exceedsDaily) { reject('daily'); continue }

      // Check available rooms
      let availableRooms = []
      if (isRoomless) {
        availableRooms = [null]
      } else {
        availableRooms = candidateRooms.filter((rid) =>
          tsIds.every((id) => !roomBusy.has(`${rid}::${id}`))
        )
        if (availableRooms.length === 0) { reject('room', { timeslot_ids: tsIds, room_ids: candidateRooms }); continue }
      }

      // The independent validator requires the same room in adjacent lessons of this series.
      for (const period of [periods[0] - 1, periods.at(-1) + 1]) {
        const required = neighboringRooms.get(`${day}::${period}`)
        if (required) availableRooms = availableRooms.filter(room => required.size === 1 && required.has(room))
      }
      if (!availableRooms.length) { reject('adjacentRoom'); continue }

      options.push({
        day,
        timeslot_ids: tsIds,
        periods,
        withinP10: Math.max(...periods) <= 10,
        crossesLunch: Math.min(...periods) <= 4 && Math.max(...periods) >= 6,
        preferredRoomAvailable: blk.room_id ? availableRooms.includes(blk.room_id) : true,
        availableRooms,
      })
    }
  }

  // Sort: P1-10 first, unbroken before lunch-bridged, then earliest period
  options.sort((a, b) => {
    if (a.withinP10 !== b.withinP10) return a.withinP10 ? -1 : 1
    if (a.crossesLunch !== b.crossesLunch) return a.crossesLunch ? 1 : -1
    return a.periods[0] - b.periods[0]
  })

  return {
    blockId: blk.block_id,
    length,
    totalOptions: options.length,
    blocked,
    options,
  }
}
