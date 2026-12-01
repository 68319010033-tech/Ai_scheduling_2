import { FILE_TYPES } from './fileTypes'

const val = (r, c) => String(r[c] ?? '').trim()

export function validateTables(tables) {
  const issues = []
  let n = 0
  const add = (type, row, col, severity, message) =>
    issues.push({ id: ++n, type, row, col, severity, message })

  // 1) โครงสร้างตาราง ค่าว่าง ชนิดตัวเลข ค่าซ้ำ
  for (const t of FILE_TYPES) {
    const tb = tables[t.id]
    if (!tb) {
      add(t.id, -1, '', 'error', `ยังไม่มีไฟล์ประเภท${t.label}`)
      continue
    }
    const missingCols = t.required.filter((c) => !tb.headers.includes(c))
    if (missingCols.length) {
      add(t.id, -1, missingCols[0], 'error', `ไม่พบคอลัมน์: ${missingCols.join(', ')}`)
      continue
    }
    const seen = new Map()
    tb.rows.forEach((r, i) => {
      for (const c of t.required) if (!val(r, c)) add(t.id, i, c, 'error', `ค่าว่างในคอลัมน์ ${c}`)
      for (const c of t.ints) {
        const v = val(r, c)
        if (v && !/^\d+$/.test(v)) add(t.id, i, c, 'error', `${c} ต้องเป็นจำนวนเต็มไม่ติดลบ (พบ "${v}")`)
      }
      if (t.key.every((c) => val(r, c))) {
        const k = t.key.map((c) => val(r, c)).join('|')
        if (seen.has(k)) {
          // คู่ซ้ำใน teach/register เป็นคำเตือน ส่วน ID ซ้ำเป็นข้อผิดพลาด
          add(t.id, i, t.key[0], t.key.length > 1 ? 'warning' : 'error', `ซ้ำกับแถว ${seen.get(k) + 2}`)
        } else seen.set(k, i)
      }
    })
  }

  // 2) ห้อง placeholder / วิชาไม่มีคาบ
  tables.room?.rows.forEach((r, i) => {
    if (val(r, 'room_id').includes('?')) add('room', i, 'room_id', 'warning', 'รหัสห้องเป็นตัวแทน (placeholder)')
  })
  tables.subject?.rows.forEach((r, i) => {
    if (/^\d+$/.test(val(r, 'theory')) && /^\d+$/.test(val(r, 'practice')) && +val(r, 'theory') + +val(r, 'practice') === 0)
      add('subject', i, 'theory', 'warning', 'ทฤษฎี + ปฏิบัติ = 0 คาบ')
  })

  // 3) อ้างอิงข้ามตาราง
  const ids = (type, col) => new Set((tables[type]?.rows ?? []).map((r) => val(r, col)).filter(Boolean))
  const sets = {
    teacher: ids('teacher', 'teacher_id'),
    subject: ids('subject', 'subject_id'),
    student_group: ids('student_group', 'group_id'),
  }
  const refs = [
    ['teach', 'teacher_id', 'teacher', 'ครู'],
    ['teach', 'subject_id', 'subject', 'รายวิชา'],
    ['register', 'group_id', 'student_group', 'กลุ่มการเรียน'],
    ['register', 'subject_id', 'subject', 'รายวิชา'],
  ]
  for (const [type, col, target, label] of refs) {
    if (!tables[type] || !tables[target] || !tables[type].headers.includes(col)) continue
    tables[type].rows.forEach((r, i) => {
      const v = val(r, col)
      if (v && !sets[target].has(v)) add(type, i, col, 'error', `ไม่พบ ${col} "${v}" ในตาราง${label}`)
    })
  }

  // 4) วิชาที่ลงทะเบียนแต่ไม่มีครูใน teach
  if (tables.register && tables.teach && tables.teach.headers.includes('subject_id')) {
    const taught = ids('teach', 'subject_id')
    tables.register.rows.forEach((r, i) => {
      const v = val(r, 'subject_id')
      if (v && sets.subject.has(v) && !taught.has(v)) add('register', i, 'subject_id', 'warning', `วิชา ${v} ไม่มีครูใน teach`)
    })
  }
  return issues
}