export const DAY_TH = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์']
const DAY_EN = ['MON', 'TUE', 'WED', 'THU', 'FRI']
export const LUNCH = [5] // C02: ไม่มีคาบเรียนในคาบ 5 ใช้เป็นช่วงพักกลางวัน

export function dayIndex(day) {
  const s = String(day).trim()
  const e = DAY_EN.indexOf(s.slice(0, 3).toUpperCase())
  if (e >= 0) return e
  return DAY_TH.findIndex((d) => s.startsWith(d.slice(0, 3)))
}

// ใช้เมื่อ backend ไม่ส่งชื่อมาให้ (ดึงจากตารางที่นำเข้า)
export function mastersFromTables(t) {
  const map = (type, idCol, nameCol) =>
    Object.fromEntries((t[type]?.rows ?? []).map((r) => [r[idCol], r[nameCol]]))
  return {
    teachers: map('teacher', 'teacher_id', 'teacher_name'),
    subjects: map('subject', 'subject_id', 'subject_name'),
    rooms: map('room', 'room_id', 'room_name'),
    groups: map('student_group', 'group_id', 'group_name'),
    timeslots: Object.fromEntries(
      (t.timeslot?.rows ?? []).map((r) => [r.timeslot_id, { day: r.day, period: r.period, start: r.start, end: r.end }]),
    ),
  }
}

// รวมแถว output (1 แถว = 1 กลุ่ม 1 คาบ) ที่เหมือนกันทุกอย่างเป็น 1 ช่อง ถือเป็นคลาสเรียนร่วม ไม่ใช่ชนกัน
export function buildCells(rows, masters) {
  const map = new Map()
  for (const r of rows) {
    const ts = masters.timeslots[r.timeslot_id]
    if (!ts) continue
    const key = [r.timeslot_id, r.subject_id, r.teacher_id, r.room_id].join('|')
    let c = map.get(key)
    if (!c) {
      c = {
        day: dayIndex(ts.day),
        period: Number(ts.period),
        start: ts.start,
        end: ts.end,
        subjectId: r.subject_id,
        teacherId: r.teacher_id,
        roomId: r.room_id || null,
        groupIds: [],
      }
      map.set(key, c)
    }
    if (!c.groupIds.includes(r.group_id)) c.groupIds.push(r.group_id)
  }
  return [...map.values()]
}

export function cellsFor(cells, kind, id) {
  return cells.filter((c) =>
    kind === 'group' ? c.groupIds.includes(id) : kind === 'teacher' ? c.teacherId === id : c.roomId === id,
  )
}

// ผสานเฉพาะคาบติดกัน วันเดียวกัน กิจกรรมเดียวกัน ห้องเดียวกัน กลุ่มเดียวกัน
export function buildBlocks(cells) {
  const blocks = []
  const sorted = cells.filter((c) => c.day >= 0).sort((a, b) => a.day - b.day || a.period - b.period)
  let prev = null
  for (const c of sorted) {
    const same =
      prev &&
      prev.day === c.day &&
      prev.endPeriod + 1 === c.period &&
      prev.subjectId === c.subjectId &&
      prev.teacherId === c.teacherId &&
      prev.roomId === c.roomId &&
      [...prev.groupIds].sort().join() === [...c.groupIds].sort().join()
    if (same) {
      prev.endPeriod = c.period
      prev.end = c.end
      prev.span++
    } else {
      prev = {
        day: c.day, startPeriod: c.period, endPeriod: c.period, start: c.start, end: c.end, span: 1,
        subjectId: c.subjectId, teacherId: c.teacherId, roomId: c.roomId, groupIds: c.groupIds,
      }
      blocks.push(prev)
    }
  }
  return blocks
}

// แสดงคาบ 1-10 เสมอ ส่วน 11 และ 12 แสดงเฉพาะคาบที่มีเรียนจริง (เลขคาบเดิมไม่เปลี่ยน)
export function visiblePeriods(cells) {
  const used = new Set(cells.map((c) => c.period))
  return Array.from({ length: 12 }, (_, i) => i + 1).filter((p) => p <= 10 || used.has(p))
}

export function periodTimes(masters) {
  const out = {}
  for (const ts of Object.values(masters.timeslots)) {
    const p = Number(ts.period)
    if (!out[p]) out[p] = { start: ts.start, end: ts.end }
  }
  return out
}

// สีประจำวิชาคงที่: เรียง ID แล้วใช้ golden angle
export function subjectColors(rows) {
  const ids = [...new Set(rows.map((r) => r.subject_id))].sort()
  return Object.fromEntries(
    ids.map((id, i) => {
      const h = Math.round((i * 137.508) % 360)
      return [id, { text: `hsl(${h} 55% 20%)`, fill: `hsl(${h} 76% 90%)`, border: `hsl(${h} 52% 64%)` }]
    }),
  )
}