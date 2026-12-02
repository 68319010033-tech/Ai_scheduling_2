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
export function buildCells(rows, masters, events = []) {
  const eventBlocks = new Map()
  for (const event of events) {
    for (const slot of event.timeslot_ids ?? []) eventBlocks.set(JSON.stringify([event.event_id, String(slot)]), event.block_id)
  }
  const map = new Map()
  for (const r of rows) {
    const ts = masters.timeslots[r.timeslot_id]
    if (!ts) continue
    const blockId = r.block_id ?? eventBlocks.get(JSON.stringify([r.event_id, String(r.timeslot_id)]))
    const key = [blockId, r.timeslot_id, r.subject_id, r.teacher_id, r.room_id].join('|')
    let c = map.get(key)
    if (!c) {
      c = {
        day: dayIndex(ts.day),
        period: Number(ts.period),
        start: ts.start,
        end: ts.end,
        subjectId: r.subject_id,
        blockId,
        eventKind: r.kind,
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

const THEORY_ROOM = /theory|ทฤษฎี|บรรยาย|สามัญ/i

export function matchesTimetableRule(cell, rule, subjects, rooms) {
  if (rule === 'class.homeroom') return cell.eventKind === 'homeroom' || cell.subjectId === 'HOMEROOM'
  if (rule === 'class.shared_groups') return cell.groupIds.length > 1
  if (rule === 'time.activity_lock') {
    if (cell.day !== 2 || ![8, 9].includes(cell.period)) return false
    if (cell.eventKind) return cell.eventKind === 'activity'
    return ['30000-2002', '30000-2004'].includes(cell.subjectId)
      || Boolean(subjects.get(cell.subjectId)?.subject_name?.includes('กิจกรรม'))
  }
  if (rule !== 'room.type_match') return false
  const subject = subjects.get(cell.subjectId)
  const room = rooms.get(cell.roomId)
  if (!subject || !room) return false
  const type = String(room.room_type ?? '').trim()
  const theoryRoom = !type || THEORY_ROOM.test(type)
  const theory = Number(subject.theory || 0)
  const practice = Number(subject.practice || 0)
  return (theory > 0 && practice === 0 && theoryRoom) || (practice > 0 && theory === 0 && !theoryRoom)
}

export function isMeetingTeacher(teacher) {
  return /หัวหน้า|ผู้บริหาร|รองผู้อำนวยการ|ผู้อำนวยการ|leader|head/i.test(String(teacher?.role ?? ''))
}

// ผสานเฉพาะคาบติดกัน วันเดียวกัน กิจกรรมเดียวกัน ห้องเดียวกัน กลุ่มเดียวกัน
export function buildBlocks(cells) {
  const blocks = []
  const sorted = cells.filter((c) => c.day >= 0).sort((a, b) => a.day - b.day || a.period - b.period)
  let prev = null
  for (const c of sorted) {
    const same =
      prev &&
      prev.blockId === c.blockId &&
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
        blockId: c.blockId, day: c.day, startPeriod: c.period, endPeriod: c.period, start: c.start, end: c.end, span: 1,
        subjectId: c.subjectId, teacherId: c.teacherId, roomId: c.roomId, groupIds: c.groupIds,
      }
      blocks.push(prev)
    }
  }
  return blocks
}

export const TIMETABLE_PERIODS = Object.freeze(Array.from({ length: 12 }, (_, index) => index + 1))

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
// Each choice is a continuous run containing the selected block.
export function mergeChoices(events, selected) {
  if (!selected) return []
  const groupsKey = event => JSON.stringify([...event.group_ids].map(String).sort())
  const groups = groupsKey(selected)
  const matches = events.filter(event => event.day === selected.day && event.subject_id === selected.subject_id
    && event.teacher_id === selected.teacher_id && groupsKey(event) === groups && event.periods?.length)
    .sort((a, b) => Math.min(...a.periods) - Math.min(...b.periods))
  const index = matches.indexOf(selected)
  if (index < 0) return []
  function adjacent(left, right) {
    const end = Math.max(...left.periods)
    return Math.min(...right.periods) === (end === 4 ? 6 : end + 1)
  }
  let first = index
  let last = index
  while (first > 0 && adjacent(matches[first - 1], matches[first])) first--
  while (last + 1 < matches.length && adjacent(matches[last], matches[last + 1])) last++
  const choices = []
  for (let start = first; start <= index; start++) {
    for (let end = index; end <= last; end++) {
      if (start === end) continue
      const run = matches.slice(start, end + 1)
      choices.push({ blockIds: run.map(event => event.block_id), periods: run.flatMap(event => event.periods), room: run[0].room_id })
    }
  }
  return choices
}
