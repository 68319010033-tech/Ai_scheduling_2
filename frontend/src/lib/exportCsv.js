import Papa from 'papaparse'

// สัญญา output ตาม DataIndex หน้า 5: 5 คอลัมน์ ลำดับนี้ ห้ามมีคอลัมน์อื่น
export const OUTPUT_FILENAME = 'output.csv'
export const OUTPUT_HEADER = ['group_id', 'timeslot_id', 'subject_id', 'teacher_id', 'room_id']

const LUNCH_PERIOD = 5 // C02
const MAX_PERIODS_PER_DAY = 10 // C05

export const DAY_LABELS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์']
const DAY_CODES = { MON: 0, TUE: 1, WED: 2, THU: 3, FRI: 4, SAT: 5, SUN: 6 }
const DAY_THAI = { จันทร์: 0, อังคาร: 1, พุธ: 2, พฤหัสบดี: 3, พฤหัส: 3, ศุกร์: 4, เสาร์: 5, อาทิตย์: 6 }

export const clean = (v) => (v === null || v === undefined ? '' : String(v).trim())

export function dayIndex(v) {
  const s = clean(v)
  if (s in DAY_THAI) return DAY_THAI[s]
  return DAY_CODES[s.slice(0, 3).toUpperCase()] ?? 99
}

// ---------- สร้างไฟล์ ----------
const cell = (v) => {
  const s = v === null || v === undefined ? '' : String(v) // ไม่ trim ไม่แก้ ID
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// ไม่ใส่ BOM โดยตั้งใจ เพราะ BOM จะทำให้ชื่อคอลัมน์แรกเพี้ยนตอนระบบตรวจอ่านไฟล์
export function buildOutputCsv(rows) {
  const lines = [OUTPUT_HEADER.join(',')]
  for (const r of rows) lines.push(OUTPUT_HEADER.map((k) => cell(r[k])).join(','))
  return lines.join('\n') + '\n'
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// ---------- ตรวจไฟล์ (อ่านกลับจากข้อความ CSV ที่จะดาวน์โหลดจริง) ----------
// [level, rule, หัวข้อ]
const META = {
  COLS: ['error', 'FORMAT', 'จำนวนคอลัมน์ไม่ครบ 5'],
  SPACE: ['error', 'FORMAT', 'มีช่องว่างหน้า/หลังค่าในช่อง'],
  BLANK: ['error', 'FORMAT', 'ช่อง group_id, timeslot_id, subject_id หรือ teacher_id ว่าง'],
  UNKNOWN: ['error', 'อ้างอิง', 'มี ID ที่ไม่พบในข้อมูลนำเข้า'],
  DUP: ['error', 'FORMAT', 'แถวซ้ำกันทุกช่อง'],
  GROUP_CLASH: ['error', 'C06', 'กลุ่มเดียวกันอยู่สองที่ในคาบเดียวกัน'],
  TEACHER_CLASH: ['error', 'C06', 'ครูอยู่สองที่ในคาบเดียวกัน (ไม่ใช่คลาสเรียนร่วม)'],
  ROOM_CLASH: ['error', 'C07', 'ห้องถูกใช้โดยวิชา/ครูต่างกันในคาบเดียวกัน'],
  LUNCH: ['error', 'C02', 'มีคาบเรียนในคาบ 5 (พักกลางวัน)'],
  OVERLOAD: ['error', 'C05', 'กลุ่มมีคาบเกิน 10 คาบต่อวัน'],
  NOTREG: ['error', 'C03', 'กลุ่มเรียนวิชาที่ไม่ได้ลงทะเบียน'],
  NOTEACH: ['error', 'C08', 'ครูสอนวิชาที่ไม่อยู่ในตาราง teach'],
  COUNT: ['error', 'C01', 'จำนวนคาบไม่เท่ากับ ทฤษฎี + ปฏิบัติ'],
  ROOM_MISMATCH: ['error', 'ห้อง', 'รหัสห้องใน CSV ไม่ตรงกับผลจัดตาราง'],
  ADVISOR_MISMATCH: ['error', 'โฮมรูม', 'ครูโฮมรูมใน CSV ไม่ตรงกับครูที่ปรึกษาในผลจัดตาราง'],
  NOROOM: ['error', 'ห้อง', 'วิชาที่ต้องใช้ห้องแต่ไม่มีรหัสห้อง'],
  NOREF: ['warn', 'อ้างอิง', 'ไม่มีข้อมูลนำเข้าให้เทียบ จึงข้ามการตรวจ ID'],
}

export function checkOutput(text, tables = {}, scheduleRows = []) {
  const rowKey = (values) => JSON.stringify(values.map(clean))
  const sourceByLesson = new Map(scheduleRows.map((row) => [
    rowKey([row.group_id, row.timeslot_id, row.subject_id]), row,
  ]))
  const found = {}
  const hit = (code, msg) => (found[code] ||= []).push(msg)

  const parsed = Papa.parse(text, { skipEmptyLines: 'greedy' })
  const [head = [], ...body] = parsed.data
  const headerOk =
    text.charCodeAt(0) !== 0xfeff &&
    head.length === OUTPUT_HEADER.length &&
    OUTPUT_HEADER.every((h, i) => head[i] === h)

  if (!headerOk) {
    return {
      headerOk: false,
      rows: [],
      stats: { rows: 0, groups: 0, sharedEvents: 0 },
      errorCount: 1,
      issues: [
        {
          level: 'error',
          rule: 'FORMAT',
          title: `หัวตารางต้องเป็น ${OUTPUT_HEADER.join(',')} เท่านั้น และห้ามมี BOM`,
          count: 1,
          examples: [`พบ: ${head.join(',') || '(ไฟล์ว่าง)'}`],
        },
      ],
    }
  }

  const T = (n) => tables?.[n] ?? []
  const idSet = (n, k) => new Set(T(n).map((r) => clean(r[k])).filter(Boolean))
  const groups = idSet('student_group', 'group_id')
  const subjects = idSet('subject', 'subject_id')
  const teachers = idSet('teacher', 'teacher_id')
  const rooms = idSet('room', 'room_id')
  const slotInfo = new Map(
    T('timeslot').map((t) => [clean(t.timeslot_id), { day: dayIndex(t.day), period: Number(t.period) }]),
  )
  const pairs = (n, a, b) => new Set(T(n).map((r) => `${clean(r[a])}|${clean(r[b])}`))
  const regPairs = pairs('register', 'group_id', 'subject_id')
  const teachPairs = pairs('teach', 'teacher_id', 'subject_id')
  const need = new Map(
    T('subject').map((s) => [clean(s.subject_id), (Number(s.theory) || 0) + (Number(s.practice) || 0)]),
  )
  if (!groups.size && !subjects.size) hit('NOREF', 'ยังไม่ได้นำเข้าข้อมูลในเครื่องนี้')

  const rows = []
  const groupSlot = new Map()
  const teacherSlot = new Map()
  const roomSlot = new Map()
  const dayLoad = new Map()
  const taken = new Map()
  const events = new Map()

  body.forEach((cells, i) => {
    const line = i + 2
    if (cells.length !== OUTPUT_HEADER.length) return hit('COLS', `บรรทัด ${line}: มี ${cells.length} คอลัมน์`)
    rows.push(Object.fromEntries(OUTPUT_HEADER.map((k, j) => [k, cells[j]])))
    if (cells.some((c) => c !== c.trim())) hit('SPACE', `บรรทัด ${line}`)

    const [G, S, SUB, TEA, R] = cells.map((c) => c.trim())
    const where = `บรรทัด ${line}: ${G} คาบ ${S}`
    if (!G || !S || !SUB || !TEA) return hit('BLANK', `บรรทัด ${line}`)
    const source = sourceByLesson.get(rowKey([G, S, SUB]))
    const homeroom = source?.kind === 'homeroom' && SUB === 'HOMEROOM'
    const expectedRoom = clean(source?.room_id)
    const expectedTeacher = clean(source?.teacher_id)
    const roomlessActivity = source?.kind === 'activity' && TEA === expectedTeacher && !expectedRoom
    if (homeroom && TEA !== expectedTeacher) {
      hit('ADVISOR_MISMATCH', `${where}: ควรเป็นครู ${expectedTeacher} แต่พบ ${TEA}`)
    }
    if (source && R !== expectedRoom) {
      hit('ROOM_MISMATCH', `${where} (${SUB}): ผลจัดตาราง ${expectedRoom || 'ไม่มีห้อง'} · CSV ${R || 'ไม่มีห้อง'}`)
    } else if (!R && !homeroom && !roomlessActivity) {
      hit('NOROOM', `${where} (${SUB})`)
    }

    const unknown = (set, v, label) => set.size && v && !set.has(v) && hit('UNKNOWN', `บรรทัด ${line}: ${label} ${v}`)
    unknown(groups, G, 'group_id')
    unknown(slotInfo.size ? new Set(slotInfo.keys()) : new Set(), S, 'timeslot_id')
    if (!homeroom) unknown(subjects, SUB, 'subject_id')
    unknown(teachers, TEA, 'teacher_id')
    unknown(rooms, R, 'room_id')

    // คลาสเรียนร่วม (C13) = ครู/ห้อง/เวลา/วิชาเดียวกัน หลายกลุ่ม ไม่นับว่าชนกัน
    const full = `${SUB}|${TEA}|${R}`
    const gk = `${G}|${S}`
    if (groupSlot.has(gk)) return hit(groupSlot.get(gk) === full ? 'DUP' : 'GROUP_CLASH', where)
    groupSlot.set(gk, full)

    const tk = `${TEA}|${S}`
    const tev = homeroom ? `${SUB}|${G}` : `${SUB}|${R}`
    if (teacherSlot.has(tk) && teacherSlot.get(tk) !== tev) hit('TEACHER_CLASH', `${where}: ครู ${TEA}`)
    else teacherSlot.set(tk, tev)

    if (R) {
      const rk = `${R}|${S}`
      const rev = `${SUB}|${TEA}`
      if (roomSlot.has(rk) && roomSlot.get(rk) !== rev) hit('ROOM_CLASH', `${where}: ห้อง ${R}`)
      else roomSlot.set(rk, rev)
    }

    const ek = `${S}|${full}`
    if (!events.has(ek)) events.set(ek, new Set())
    events.get(ek).add(G)

    const info = slotInfo.get(S)
    if (info) {
      if (info.period === LUNCH_PERIOD) hit('LUNCH', `${where} (${SUB})`)
      const dk = `${G}|${info.day}`
      dayLoad.set(dk, (dayLoad.get(dk) || 0) + 1)
    }
    if (!homeroom && regPairs.size && !regPairs.has(`${G}|${SUB}`)) hit('NOTREG', `${G} ไม่ได้ลงทะเบียน ${SUB}`)
    if (!homeroom && teachPairs.size && !teachPairs.has(`${TEA}|${SUB}`)) hit('NOTEACH', `${TEA} ไม่ได้สอน ${SUB}`)
    taken.set(`${G}|${SUB}`, (taken.get(`${G}|${SUB}`) || 0) + 1)
  })

  for (const [k, n] of dayLoad) {
    if (n > MAX_PERIODS_PER_DAY) {
      const [g, d] = k.split('|')
      hit('OVERLOAD', `${g} วัน${DAY_LABELS[d] ?? d}: ${n} คาบ`)
    }
  }
  if (regPairs.size && need.size) {
    for (const p of regPairs) {
      const n = need.get(p.split('|')[1])
      const got = taken.get(p) || 0
      if (n > 0 && got !== n) hit('COUNT', `${p.replace('|', ' ')}: ต้อง ${n} พบ ${got}`)
    }
  }

  const issues = Object.entries(META)
    .filter(([code]) => found[code]?.length)
    .map(([code, [level, rule, title]]) => ({
      level,
      rule,
      title,
      count: found[code].length,
      examples: [...new Set(found[code])].slice(0, 5),
    }))

  return {
    headerOk: true,
    rows,
    issues,
    errorCount: issues.filter((x) => x.level === 'error').reduce((s, x) => s + x.count, 0),
    stats: {
      rows: rows.length,
      groups: new Set(rows.map((r) => r.group_id)).size,
      sharedEvents: [...events.values()].filter((s) => s.size > 1).length,
    },
  }
}