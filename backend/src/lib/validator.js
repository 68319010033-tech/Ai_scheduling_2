import { normalizeRulesMap } from './rules.js'

const LEADER_KEYWORDS = ['หัวหน้า', 'ผู้บริหาร', 'รองผู้อำนวยการ', 'ผู้อำนวยการ', 'leader', 'head']
const ACTIVITY_SUBJECT_IDS = new Set(['30000-2002', '30000-2004'])

function isLeaderRole(role) {
  const r = String(role || '').toLowerCase()
  return LEADER_KEYWORDS.some((kw) => r.includes(kw))
}

function isTuesday(day) {
  const d = String(day || '').trim().toLowerCase()
  return d === 'tue' || d === 'tuesday' || d === 'อังคาร' || d === 'วันอังคาร' || d === '2'
}

export function isWednesday(day) {
  const d = String(day || '').trim().toLowerCase()
  return d === 'wed' || d === 'wednesday' || d === 'พุธ' || d === 'วันพุธ' || d === '3'
}

export function isActivitySubject(subject) {
  if (!subject) return false
  if (ACTIVITY_SUBJECT_IDS.has(String(subject.subject_id))) return true
  return String(subject.subject_name || '').includes('กิจกรรม')
}

function isTheoryRoom(roomType) {
  const rt = String(roomType || '').trim().toLowerCase()
  return rt === '' || rt.includes('theory') || rt.includes('ทฤษฎี') || rt.includes('บรรยาย') || rt.includes('สามัญ')
}

export function validateSchedule({ tables, rows, decisions = {}, rules = {} }) {
  const enabled = normalizeRulesMap(rules)
  const safeRows = Array.isArray(rows) ? rows : []

  const subjectsById = new Map((tables.subject || []).map((s) => [String(s.subject_id), s]))
  const teachersById = new Map((tables.teacher || []).map((t) => [String(t.teacher_id), t]))
  const roomsById = new Map((tables.room || []).map((r) => [String(r.room_id), r]))
  const timeslotsById = new Map((tables.timeslot || []).map((ts) => [String(ts.timeslot_id), ts]))
  const groupsById = new Map((tables.student_group || []).map((g) => [String(g.group_id), g]))

  const eligibleBySubject = new Map()
  for (const row of tables.teach || []) {
    const sid = String(row.subject_id)
    if (!eligibleBySubject.has(sid)) eligibleBySubject.set(sid, new Set())
    eligibleBySubject.get(sid).add(String(row.teacher_id))
  }

  const ruleResults = []
  const addRule = (id, name, violations) => {
    ruleResults.push({
      id,
      name,
      passed: violations.length === 0,
      violations: violations.length,
      examples: violations.slice(0, 5),
    })
  }

  // 1. Workload completeness
  {
    const expected = new Map()
    for (const reg of tables.register || []) {
      const gid = String(reg.group_id)
      const sid = String(reg.subject_id)
      const subj = subjectsById.get(sid)
      const reqPeriods = Number(subj?.theory || 0) + Number(subj?.practice || 0)
      expected.set(`${gid}::${sid}`, reqPeriods)
    }
    const actual = new Map()
    for (const r of safeRows) {
      if (r.kind === 'homeroom' || String(r.subject_id) === 'HOMEROOM') continue
      const key = `${r.group_id}::${r.subject_id}`
      actual.set(key, (actual.get(key) || 0) + 1)
    }
    const violations = []
    for (const [key, reqPeriods] of expected.entries()) {
      const got = actual.get(key) || 0
      if (got !== reqPeriods) {
        const [gid, sid] = key.split('::')
        violations.push(`กลุ่ม ${gid} วิชา ${sid}: ต้องการ ${reqPeriods} คาบ แต่จัดได้ ${got} คาบ`)
      }
    }
    for (const [key, got] of actual.entries()) {
      if (!expected.has(key)) {
        const [gid, sid] = key.split('::')
        violations.push(`กลุ่ม ${gid} วิชา ${sid}: ไม่ได้ลงทะเบียนแต่พบในตาราง ${got} คาบ`)
      }
    }
    addRule('baseline.workload_complete', 'ครบถ้วนตามจำนวนคาบที่ลงทะเบียน', violations)
  }

  // 2. Lunch exclusion (period 5)
  {
    const violations = []
    for (const r of safeRows) {
      const ts = timeslotsById.get(String(r.timeslot_id))
      if (ts && Number(ts.period) === 5) {
        violations.push(`กลุ่ม ${r.group_id} วิชา ${r.subject_id} ถูกจัดในคาบพักกลางวัน (${ts.day} คาบ 5)`)
      }
    }
    addRule('baseline.lunch_exclusion', 'งดจัดสอนในช่วงพักกลางวัน (คาบ 5)', violations)
  }

  // 3. Max 10 periods per group per day
  {
    const perGroupDay = new Map()
    for (const r of safeRows) {
      const ts = timeslotsById.get(String(r.timeslot_id))
      if (!ts) continue
      const key = `${r.group_id}::${ts.day}`
      perGroupDay.set(key, (perGroupDay.get(key) || 0) + 1)
    }
    const violations = []
    for (const [key, count] of perGroupDay.entries()) {
      if (count > 10) {
        const [gid, day] = key.split('::')
        violations.push(`กลุ่ม ${gid} วัน ${day} เรียน ${count} คาบ (เกิน 10 คาบต่อวัน)`)
      }
    }
    addRule('baseline.max_periods_per_day', 'แต่ละกลุ่มเรียนไม่เกิน 10 คาบต่อวัน', violations)
  }

  // 4. Eligible teacher
  {
    const violations = []
    for (const r of safeRows) {
      if (r.kind === 'homeroom' || String(r.subject_id) === 'HOMEROOM') continue
      const eligible = eligibleBySubject.get(String(r.subject_id))
      if (!eligible || !eligible.has(String(r.teacher_id))) {
        violations.push(`ครู ${r.teacher_id} ไม่มีสิทธิ์สอนวิชา ${r.subject_id} (กลุ่ม ${r.group_id})`)
      }
    }
    addRule('baseline.eligible_teacher', 'ครูผู้สอนตรงตามสิทธิ์รายวิชา', violations)
  }

  // 5. No teacher overlap (shared events with same event_id counted once)
  {
    const teacherSlot = new Map()
    const violations = []
    for (const r of safeRows) {
      if (!r.teacher_id) continue
      const key = `${r.teacher_id}::${r.timeslot_id}`
      const eventKey = r.event_id || `${r.subject_id}::${r.group_id}`
      if (!teacherSlot.has(key)) {
        teacherSlot.set(key, new Set([eventKey]))
      } else {
        const set = teacherSlot.get(key)
        if (!set.has(eventKey)) {
          set.add(eventKey)
          violations.push(`ครู ${r.teacher_id} สอนชนกันที่ช่วงเวลา ${r.timeslot_id}`)
        }
      }
    }
    addRule('baseline.no_teacher_overlap', 'ครูผู้สอนไม่สอนซ้อนทับเวลาเดียวกัน', violations)
  }

  // 6. No room overlap (null room_id ignored; shared events counted once)
  {
    const roomSlot = new Map()
    const violations = []
    for (const r of safeRows) {
      if (!r.room_id) continue
      const key = `${r.room_id}::${r.timeslot_id}`
      const eventKey = r.event_id || `${r.subject_id}::${r.group_id}`
      if (!roomSlot.has(key)) {
        roomSlot.set(key, new Set([eventKey]))
      } else {
        const set = roomSlot.get(key)
        if (!set.has(eventKey)) {
          set.add(eventKey)
          violations.push(`ห้องเรียน ${r.room_id} ใช้งานซ้อนทับที่ช่วงเวลา ${r.timeslot_id}`)
        }
      }
    }
    addRule('baseline.no_room_overlap', 'ห้องเรียนไม่ใช้งานซ้อนทับเวลาเดียวกัน', violations)
  }

  // 7. No student group overlap
  {
    const groupSlot = new Map()
    const violations = []
    for (const r of safeRows) {
      const key = `${r.group_id}::${r.timeslot_id}`
      if (groupSlot.has(key)) {
        violations.push(`กลุ่มเรียน ${r.group_id} เรียนซ้อนทับที่ช่วงเวลา ${r.timeslot_id}`)
      } else {
        groupSlot.set(key, r.subject_id)
      }
    }
    addRule('baseline.no_group_overlap', 'กลุ่มเรียนไม่เรียนซ้อนทับเวลาเดียวกัน', violations)
  }

  // 8. First-period room rule: consecutive periods with same day, group, subject, teacher use the same room
  {
    const bySeries = new Map()
    for (const r of safeRows) {
      const ts = timeslotsById.get(String(r.timeslot_id))
      if (!ts) continue
      const key = `${ts.day}::${r.group_id}::${r.subject_id}::${r.teacher_id}`
      if (!bySeries.has(key)) bySeries.set(key, [])
      bySeries.get(key).push({ period: Number(ts.period), room_id: r.room_id ?? null, ts })
    }
    const violations = []
    for (const [key, items] of bySeries.entries()) {
      items.sort((a, b) => a.period - b.period)
      for (let i = 1; i < items.length; i++) {
        if (items[i].period === items[i - 1].period + 1) {
          if (items[i].room_id !== items[i - 1].room_id) {
            const [day, gid, sid] = key.split('::')
            violations.push(
              `วัน ${day} กลุ่ม ${gid} วิชา ${sid} คาบต่อเนื่อง ${items[i - 1].period}–${items[i].period} ใช้ห้องต่างกัน (${items[i - 1].room_id} กับ ${items[i].room_id})`
            )
          }
        }
      }
    }
    addRule('baseline.first_period_room', 'คาบต่อเนื่องในวิชาเดียวกันใช้ห้องของคาบแรกตลอดช่วง', violations)
  }

  // Optional 9. room.type_match
  if (enabled['room.type_match']) {
    const byBlockStart = new Map()
    for (const r of safeRows) {
      if (!r.room_id || r.kind === 'homeroom' || String(r.subject_id) === 'HOMEROOM') continue
      const ts = timeslotsById.get(String(r.timeslot_id))
      if (!ts) continue
      const key = `${ts.day}::${r.group_id}::${r.subject_id}::${r.teacher_id}`
      if (!byBlockStart.has(key)) byBlockStart.set(key, [])
      byBlockStart.get(key).push({ period: Number(ts.period), row: r })
    }
    const violations = []
    for (const items of byBlockStart.values()) {
      items.sort((a, b) => a.period - b.period)
      const first = items[0].row
      const subj = subjectsById.get(String(first.subject_id))
      const room = roomsById.get(String(first.room_id))
      if (!subj || !room) continue
      const theory = Number(subj.theory || 0)
      const practice = Number(subj.practice || 0)
      // If pure theory (practice === 0), require a theory room; if pure practice (theory === 0), require non-theory lab room (when available)
      if (practice === 0 && theory > 0 && !isTheoryRoom(room.room_type)) {
        violations.push(`วิชาทฤษฎี ${first.subject_id} (กลุ่ม ${first.group_id}) ถูกจัดในห้อง ${room.room_id} (${room.room_type})`)
      } else if (theory === 0 && practice > 0 && isTheoryRoom(room.room_type)) {
        const hasLabRooms = (tables.room || []).some((rm) => !isTheoryRoom(rm.room_type))
        if (hasLabRooms) {
          violations.push(`วิชาปฏิบัติ ${first.subject_id} (กลุ่ม ${first.group_id}) ถูกจัดในห้องทฤษฎี ${room.room_id}`)
        }
      }
    }
    addRule('room.type_match', 'จับคู่ประเภทห้องเรียนให้ตรงกับรายวิชา', violations)
  }

  // Optional 10. teacher.leader_meeting (Tuesday period 8)
  if (enabled['teacher.leader_meeting']) {
    const violations = []
    for (const r of safeRows) {
      const teacher = teachersById.get(String(r.teacher_id))
      const ts = timeslotsById.get(String(r.timeslot_id))
      if (teacher && ts && isLeaderRole(teacher.role) && isTuesday(ts.day) && Number(ts.period) === 8) {
        violations.push(`ครู ${teacher.teacher_id} (${teacher.role}) ถูกจัดสอนช่วงประชุมหัวหน้างาน (วันอังคาร คาบ 8)`)
      }
    }
    addRule('teacher.leader_meeting', 'งดสอนช่วงประชุมหัวหน้างาน (วันอังคาร คาบ 8)', violations)
  }

  // Optional 11. class.homeroom
  if (enabled['class.homeroom']) {
    const homeroomCount = new Map()
    const advisorMap = decisions?.advisorMap || {}
    const violations = []
    for (const r of safeRows) {
      if (r.kind === 'homeroom' || String(r.subject_id) === 'HOMEROOM') {
        const gid = String(r.group_id)
        homeroomCount.set(gid, (homeroomCount.get(gid) || 0) + 1)
        const expectedAdvisor = advisorMap[gid]
        if (expectedAdvisor && String(r.teacher_id) !== String(expectedAdvisor)) {
          violations.push(`กลุ่ม ${gid} คาบโฮมรูมจัดครู ${r.teacher_id} แทนที่ปรึกษา ${expectedAdvisor}`)
        }
      }
    }
    for (const gid of groupsById.keys()) {
      if ((homeroomCount.get(gid) || 0) < 1) {
        violations.push(`กลุ่ม ${gid} ไม่มีคาบโฮมรูมในตาราง`)
      }
    }
    addRule('class.homeroom', 'จัดคาบโฮมรูมอย่างน้อย 1 คาบต่อสัปดาห์', violations)
  }

  // Optional 12. time.activity_lock (Wednesday periods 8-9)
  if (enabled['time.activity_lock']) {
    const violations = []
    for (const r of safeRows) {
      const subj = subjectsById.get(String(r.subject_id))
      if (!isActivitySubject(subj)) continue
      const ts = timeslotsById.get(String(r.timeslot_id))
      if (!ts || !isWednesday(ts.day) || ![8, 9].includes(Number(ts.period))) {
        violations.push(`วิชากิจกรรม ${r.subject_id} (กลุ่ม ${r.group_id}) ไม่ได้อยู่ในวันพุธ คาบ 8–9`)
      }
    }
    addRule('time.activity_lock', 'ล็อกคาบกิจกรรมพัฒนาผู้เรียน (วันพุธ คาบ 8–9)', violations)
  }

  const valid = ruleResults.every((r) => r.passed)
  return { valid, rules: ruleResults }
}
