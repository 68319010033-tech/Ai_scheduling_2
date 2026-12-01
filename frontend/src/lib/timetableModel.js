import { clean, dayIndex } from './exportCsv'

// view model กลางของตารางเรียน: ใช้ร่วมกันระหว่าง Excel (exportWorkbook.js) และพิมพ์/PDF (PrintView.vue)
const HIDE_FROM = 11 // คาบที่ >= 11 จะซ่อนเมื่อเกินคาบสุดท้ายที่ใช้ (คงเลขคาบเดิม)

export const KIND_LABEL = { group: 'กลุ่ม', teacher: 'ครู', room: 'ห้อง' }
const META = {
  group: ['student_group', 'group_id', 'group_name'],
  teacher: ['teacher', 'teacher_id', 'teacher_name'],
  room: ['room', 'room_id', 'room_name'],
}

export function buildModels(rows, tables = {}, kind = 'group') {
  const T = (n) => tables[n] ?? []
  const [metaTable, idKey, nameKey] = META[kind]
  const slots = new Map(
    T('timeslot').map((t) => [
      clean(t.timeslot_id),
      { day: dayIndex(t.day), period: Number(t.period), start: clean(t.start), end: clean(t.end) },
    ]),
  )
  const subjects = new Map(T('subject').map((s) => [clean(s.subject_id), s]))
  const teachers = new Map(T('teacher').map((t) => [clean(t.teacher_id), clean(t.teacher_name)]))
  const rooms = new Map(T('room').map((r) => [clean(r.room_id), clean(r.room_name)]))
  const meta = new Map(T(metaTable).map((x) => [clean(x[idKey]), x]))
  const registered = new Map()
  T('register').forEach((r) => {
    const g = clean(r.group_id)
    if (!registered.has(g)) registered.set(g, [])
    registered.get(g).push(clean(r.subject_id))
  })

  const periodTime = new Map()
  const allDays = new Set()
  slots.forEach((s) => {
    allDays.add(s.day)
    if (!periodTime.has(s.period)) periodTime.set(s.period, [s.start, s.end].filter(Boolean).join('-'))
  })

  // คลาสเรียนร่วม: เวลา/วิชา/ครู/ห้องเดียวกัน = เหตุการณ์เดียว มีหลายกลุ่ม (ครูและห้องนับครั้งเดียว)
  const evKey = (r) => ['timeslot_id', 'subject_id', 'teacher_id', 'room_id'].map((k) => clean(r[k])).join('|')
  const joint = new Map()
  rows.forEach((r) => {
    const k = evKey(r)
    if (!joint.has(k)) joint.set(k, new Set())
    joint.get(k).add(clean(r.group_id))
  })

  const warnings = []
  const byEntity = new Map()
  rows.forEach((r) => {
    const id = clean(r[idKey])
    if (!id) return // เช่นกิจกรรมที่ไม่มีห้อง ไม่อยู่ในมุมมองห้อง
    const slot = slots.get(clean(r.timeslot_id))
    if (!slot) return warnings.push(`ไม่พบ timeslot ${r.timeslot_id}`)
    if (!byEntity.has(id)) byEntity.set(id, new Map())
    const roomId = clean(r.room_id)
    const subjectId = clean(r.subject_id)
    byEntity.get(id).set(`${slot.day}|${slot.period}`, {
      subject_id: subjectId,
      subject_name: clean(subjects.get(subjectId)?.subject_name) || (subjectId === 'HOMEROOM' ? 'กิจกรรมโฮมรูม' : ''),
      teacher_id: clean(r.teacher_id),
      room_id: roomId,
      room_name: rooms.get(roomId) || roomId,
      groups: [...joint.get(evKey(r))].sort(),
    })
  })

  const order = [...meta.keys(), ...[...byEntity.keys()].filter((id) => !meta.has(id))].filter((id) =>
    byEntity.has(id),
  )

  const models = order.map((id) => {
    const cells = byEntity.get(id)
    const used = new Set([...cells.keys()].map((k) => Number(k.split('|')[1])))
    // คาบ 11-12 ซ่อนเฉพาะที่อยู่ท้ายตารางและไม่ได้ใช้ (ถ้าใช้คาบ 12 จะแสดงคาบ 11 เป็นคอลัมน์ว่างคั่น ไม่ให้เลขข้าม)
    const lastUsed = Math.max(...used)
    const periods = [...periodTime.keys()].sort((a, b) => a - b).filter((p) => p < HIDE_FROM || p <= lastUsed)
    const days = [...allDays]
      .sort((a, b) => a - b)
      .filter((d) => d <= 4 || [...cells.keys()].some((k) => k.startsWith(`${d}|`)))

    // รวมเฉพาะคาบติดกันในวันเดียวกัน วิชา/ครู/ห้องเดียวกัน
    const blocks = []
    for (const d of days) {
      let cur = null
      const ps = [...used].filter((p) => cells.has(`${d}|${p}`)).sort((a, b) => a - b)
      for (const p of ps) {
        const c = cells.get(`${d}|${p}`)
        const key = `${c.subject_id}|${c.teacher_id}|${c.room_id}`
        if (cur && cur.key === key && p === cur.end + 1) cur.end = p
        else blocks.push((cur = { day: d, start: p, end: p, key, cell: c }))
      }
    }

    // สรุปวิชา: กลุ่ม = ตามที่ลงทะเบียน, ครู/ห้อง = วิชาที่ปรากฏในตารางพร้อมจำนวนคาบ
    const perSubject = new Map()
    cells.forEach((c) => perSubject.set(c.subject_id, (perSubject.get(c.subject_id) || 0) + 1))
    const subjectIds = kind === 'group' ? (registered.get(id) ?? [...perSubject.keys()]) : [...perSubject.keys()]
    const subjectRows = subjectIds.map((sid) => {
      const s = subjects.get(sid) ?? {}
      const theory = Number(s.theory)
      const practice = Number(s.practice)
      return {
        id: sid,
        name: clean(s.subject_name),
        theory: Number.isNaN(theory) ? clean(s.theory) : theory,
        practice: Number.isNaN(practice) ? clean(s.practice) : practice,
        credit: clean(s.credit),
        total: kind === 'group' ? (theory || 0) + (practice || 0) : perSubject.get(sid) || 0,
      }
    })

    return {
      kind,
      id,
      name: clean(meta.get(id)?.[nameKey]),
      periods,
      days,
      blocks,
      periodTime,
      subjects: subjectRows,
      periodCount: cells.size,
    }
  })

  return { models, teachers, warnings }
}

export function cellLines(c, teachers, kind = 'group') {
  const teacher = teachers.get(c.teacher_id) || c.teacher_id
  const room = c.room_id ? `[${c.room_name || c.room_id}]` : '[ไม่ใช้ห้อง]'
  const groups = `กลุ่ม ${c.groups.join(', ')}`
  const subject = c.subject_name ? [c.subject_id, c.subject_name] : [c.subject_id]
  if (kind === 'teacher') return [...subject, groups, room]
  if (kind === 'room') return [...subject, teacher, groups]
  const lines = [...subject, teacher, room]
  if (c.groups.length > 1) lines.push(`เรียนร่วม ${c.groups.join(', ')}`)
  return lines
}