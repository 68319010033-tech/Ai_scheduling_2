// ข้อมูลสมมติสำหรับพัฒนา UI เท่านั้น (เวลาคาบก็สมมติ ของจริงมาจากตาราง timeslot)
const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI']
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

const timeslots = {}
DAYS.forEach((day, d) => {
  for (let p = 1; p <= 12; p++) {
    const start = 8 * 60 + 30 + (p - 1) * 50
    timeslots[String(d * 12 + p)] = { day, period: p, start: hhmm(start), end: hhmm(start + 50) }
  }
})

const masters = {
  groups: { G1: 'ปวส.1/1 เทคโนโลยีสารสนเทศ', G2: 'ปวส.1/2 สาขาวิชาเทคโนโลยีธุรกิจดิจิทัล กลุ่มเรียนภาคปกติ' },
  teachers: { T1: 'อ.สมชาย ใจดี', T2: 'อ.สมหญิง รักเรียน', T3: 'อ.วิชัย พัฒนา' },
  subjects: {
    '31901-2002': 'การเขียนโปรแกรมเว็บ',
    '20001-1001': 'ภาษาไทยเพื่ออาชีพ',
    '20000-1101': 'ภาษาอังกฤษพื้นฐาน (เรียนร่วม)',
    HOMEROOM: 'โฮมรูม',
    ACTIVITY: 'กิจกรรมองค์การวิชาชีพ',
  },
  rooms: { R6201: 'ห้องปฏิบัติการคอมพิวเตอร์ 1', R5204: 'ห้องเรียนทฤษฎี 5204' },
  timeslots,
}

// day: 0=จันทร์ ... 4=ศุกร์, p = คาบ, r ว่าง = ไม่ใช้ห้อง
const spec = [
  { g: ['G1'], s: '31901-2002', t: 'T1', r: 'R6201', day: 0, p: [1, 2, 3] },
  { g: ['G1'], s: '20001-1001', t: 'T2', r: 'R5204', day: 0, p: [6, 7] },
  { g: ['G1'], s: 'HOMEROOM', t: 'T2', r: '', day: 1, p: [8] },
  { g: ['G1', 'G2'], s: 'ACTIVITY', t: 'T3', r: '', day: 2, p: [8, 9] },
  { g: ['G1', 'G2'], s: '20000-1101', t: 'T3', r: 'R5204', day: 3, p: [1, 2] },
  { g: ['G1'], s: '31901-2002', t: 'T1', r: 'R6201', day: 4, p: [12] },
  { g: ['G2'], s: '20001-1001', t: 'T2', r: 'R5204', day: 0, p: [1, 2] },
  { g: ['G2'], s: '31901-2002', t: 'T1', r: 'R6201', day: 1, p: [1, 2, 3] },
  { g: ['G2'], s: 'HOMEROOM', t: 'T1', r: '', day: 1, p: [8] },
]

// รูปแบบเดียวกับ output.csv: group_id,timeslot_id,subject_id,teacher_id,room_id
const rows = spec.flatMap((e) =>
  e.g.flatMap((g) =>
    e.p.map((p) => ({
      group_id: g,
      timeslot_id: String(e.day * 12 + p),
      subject_id: e.s,
      teacher_id: e.t,
      room_id: e.r,
    })),
  ),
)

export const scheduleFixture = { rows, masters }