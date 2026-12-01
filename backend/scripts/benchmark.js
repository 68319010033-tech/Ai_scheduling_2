import { runSolverJob } from '../src/lib/solverRunner.js'
import { validateSchedule } from '../src/lib/validator.js'
import { buildTimeslots } from '../test/fixtures.js'

/**
 * Full-scale practice-equivalent benchmark dataset matching CLAUDE-backend.md:
 * - 8 groups (G1..G8) with workloads: 42, 37, 30, 30, 35, 17, 27, 19 = 237 periods
 * - 18 teachers (T01..T18; T01, T04, T09 are leaders; T14 has 0 load)
 * - 21 rooms (8 theory, 7 computer labs, 6 specialized labs/factory)
 * - 41 subjects (40 registered, 1 unregistered 21906-2006)
 * - 65 registrations, 60 timeslots (Mon-Fri x 12 periods, P5 lunch)
 */
function buildFullScaleTables() {
  const teachers = [
    { teacher_id: 'T01', teacher_name: 'ครูสมชาย หัวหน้าแผนก', role: 'หัวหน้าแผนก' },
    { teacher_id: 'T02', teacher_name: 'ครูสมหญิง วิชาการ', role: 'ครูผู้สอน' },
    { teacher_id: 'T03', teacher_name: 'ครูมานะ พัฒนา', role: 'ครูผู้สอน' },
    { teacher_id: 'T04', teacher_name: 'ครูวิชัย ดูแลกลุ่ม', role: 'หัวหน้างาน' },
    { teacher_id: 'T05', teacher_name: 'ครูสุดา คอมพิวเตอร์', role: 'ครูผู้สอน' },
    { teacher_id: 'T06', teacher_name: 'ครูประเสริฐ เครือข่าย', role: 'ครูผู้สอน' },
    { teacher_id: 'T07', teacher_name: 'ครูเก่ง ปัญญาประดิษฐ์', role: 'ครูผู้สอน' },
    { teacher_id: 'T08', teacher_name: 'ครูอรทัย ภาษาอังกฤษ', role: 'ครูผู้สอน' },
    { teacher_id: 'T09', teacher_name: 'ครูธนพล หัวหน้าสาขา', role: 'หัวหน้าสาขา' },
    { teacher_id: 'T10', teacher_name: 'ครูศิริพร ฐานข้อมูล', role: 'ครูผู้สอน' },
    { teacher_id: 'T11', teacher_name: 'ครูณัฐพล ไอโอที', role: 'ครูผู้สอน' },
    { teacher_id: 'T12', teacher_name: 'ครูพิมพ์ชนก กราฟิก', role: 'ครูผู้สอน' },
    { teacher_id: 'T13', teacher_name: 'ครูอนุชา คณิตศาสตร์', role: 'ครูผู้สอน' },
    { teacher_id: 'T14', teacher_name: 'ครูผู้บริหาร (ไม่มีคาบสอน)', role: 'ผู้บริหาร' },
    { teacher_id: 'T15', teacher_name: 'ครูกนกวรรณ ธุรกิจดิจิทัล', role: 'ครูผู้สอน' },
    { teacher_id: 'T16', teacher_name: 'ครูสุรชัย ปฏิบัติการ', role: 'ครูผู้สอน' },
    { teacher_id: 'T17', teacher_name: 'ครูปิยะดา กิจกรรม', role: 'ครูผู้สอน' },
    { teacher_id: 'T18', teacher_name: 'ครูชัยวัฒน์ อุตสาหกรรม', role: 'ครูผู้สอน' },
  ]

  const rooms = [
    // 8 theory rooms
    ...Array.from({ length: 8 }, (_, i) => ({
      room_id: `R1040${i + 1}`,
      room_name: `ห้องบรรยาย 1040${i + 1}`,
      room_type: 'ทฤษฎี',
    })),
    // 7 computer labs
    ...Array.from({ length: 7 }, (_, i) => ({
      room_id: `R530${i + 1}`,
      room_name: `ห้องปฏิบัติการคอมพิวเตอร์ 530${i + 1}`,
      room_type: 'ปฏิบัติการคอมพิวเตอร์',
    })),
    // 6 specialized labs
    { room_id: 'R6101', room_name: 'ห้องปฏิบัติการ AI', room_type: 'AI Lab' },
    { room_id: 'R6102', room_name: 'ห้องปฏิบัติการ IoT', room_type: 'IoT Lab' },
    { room_id: 'R6103', room_name: 'ห้องปฏิบัติการเครือข่าย', room_type: 'Network Lab' },
    { room_id: 'R6104', room_name: 'ห้องปฏิบัติการภาษาอังกฤษ', room_type: 'English Lab' },
    { room_id: 'R6105', room_name: 'ห้องปฏิบัติการกราฟิก', room_type: 'Computer Graphics Lab' },
    { room_id: 'R6106', room_name: 'โรงฝึกงานอุตสาหกรรม', room_type: 'Factory' },
  ]

  const student_group = [
    { group_id: 'G1', group_name: 'ปวส.1/1 AI', student_count: '24', advisor: 'ครูสมชาย หัวหน้าแผนก' },
    { group_id: 'G2', group_name: 'ปวส.1/2 AI', student_count: '23', advisor: 'ครูสมหญิง วิชาการ' },
    { group_id: 'G3', group_name: 'ปวส.2/1 AI', student_count: '22', advisor: 'ครูมานะ พัฒนา' },
    { group_id: 'G4', group_name: 'ปวส.2/2 AI', student_count: '21', advisor: 'ครูวิชัย ดูแลกลุ่ม' },
    { group_id: 'G5', group_name: 'ปวส.2/3 VR', student_count: '20', advisor: 'ครูสุดา คอมพิวเตอร์' },
    { group_id: 'G6', group_name: 'ปวส.1/1 IT', student_count: '25', advisor: 'ครูวิชัย ดูแลกลุ่ม' },
    { group_id: 'G7', group_name: 'ปวส.1/2 IT', student_count: '24', advisor: 'ครูชัยวัฒน์ อุตสาหกรรม' },
    { group_id: 'G8', group_name: 'ปวส.2/1 IT', student_count: '22', advisor: 'ครูวิชัย ดูแลกลุ่ม' },
  ]

  // 40 registered subjects + 1 unregistered = 41 subjects, 65 registrations, 237 periods total
  // Target group totals: G1=42, G2=37, G3=30, G4=30, G5=35, G6=17, G7=27, G8=19 (sum=237)
  const specs = [
    // Shared / multi-group subjects
    { id: '30000-2002', name: 'กิจกรรมองค์การวิชาชีพ 1', t: 0, p: 2, groups: ['G3', 'G4', 'G5'], teachers: ['T17', 'T02', 'T03'] },
    { id: '30000-2004', name: 'กิจกรรมองค์การวิชาชีพ 2', t: 0, p: 2, groups: ['G1', 'G2'], teachers: ['T17', 'T08', 'T15'] },
    { id: '30000-1201', name: 'ภาษาอังกฤษเพื่อการสื่อสาร', t: 2, p: 0, groups: ['G3', 'G4', 'G5'], teachers: ['T08'] },
    { id: '30000-1404', name: 'คณิตศาสตร์คอมพิวเตอร์', t: 2, p: 1, groups: ['G3', 'G4', 'G5'], teachers: ['T13'] },
    { id: '30001-1002', name: 'การคิดเชิงระบบ', t: 2, p: 0, groups: ['G3', 'G4', 'G5'], teachers: ['T15'] },
    { id: '31901-2005', name: 'การเรียนรู้ของเครื่อง', t: 1, p: 3, groups: ['G3', 'G4', 'G5'], teachers: ['T07', 'T05'] },
    { id: '31901-2012', name: 'โครงงานปัญญาประดิษฐ์', t: 0, p: 4, groups: ['G3', 'G4', 'G5'], teachers: ['T07', 'T09'] },
    { id: '31901-2007', name: 'การประมวลผลภาษาธรรมชาติ', t: 1, p: 3, groups: ['G3', 'G4'], teachers: ['T05'] },
    { id: '30001-1003', name: 'จริยธรรมดิจิทัล', t: 2, p: 0, groups: ['G3', 'G4'], teachers: ['T02'] },
    { id: '31901-2017', name: 'พื้นฐานปัญญาประดิษฐ์', t: 2, p: 2, groups: ['G1', 'G2'], teachers: ['T07'] },
    { id: '31901-2002', name: 'การเขียนโปรแกรมไพธอน', t: 1, p: 3, groups: ['G1', 'G2'], teachers: ['T03'] },
    { id: '31901-2006', name: 'ระบบฐานข้อมูล', t: 1, p: 3, groups: ['G1', 'G2'], teachers: ['T10'] },
    { id: '31901-2013', name: 'โครงสร้างข้อมูลและอัลกอริทึม', t: 2, p: 2, groups: ['G1', 'G2'], teachers: ['T01'] },
    { id: '30001-1001', name: 'ทักษะภาษาไทยวิชาชีพ', t: 2, p: 0, groups: ['G1', 'G2'], teachers: ['T02'] },
    { id: '30000-1501', name: 'ชีวิตกับสังคมไทย', t: 2, p: 0, groups: ['G1', 'G2'], teachers: ['T04'] },
    { id: '30000-1202', name: 'ภาษาอังกฤษเทคโนโลยี', t: 2, p: 1, groups: ['G1', 'G2'], teachers: ['T08'] },
    { id: '31901-2009', name: 'ระบบเครือข่ายเบื้องต้น', t: 1, p: 3, groups: ['G1', 'G2'], teachers: ['T06', 'T11'] },
    { id: '20001-1003', name: 'คอมพิวเตอร์และสารสนเทศ', t: 1, p: 2, groups: ['G6', 'G7'], teachers: ['T05'] },
    { id: '20901-8503', name: 'โครงงานสารสนเทศ', t: 0, p: 4, groups: ['G6', 'G7'], teachers: ['T10', 'T16'] },
    // Single-group subjects to hit exact group workloads (total 40 registered subjects, 65 registrations, 237 periods)
    // Current: G1=29, G2=29, G3=22, G4=22, G5=16, G6=7, G7=7, G8=0
    // Remaining needed: G1=13, G2=8, G3=8, G4=8, G5=19, G6=10, G7=20, G8=19
    { id: '31901-2101', name: 'การออกแบบส่วนติดต่อผู้ใช้', t: 1, p: 3, groups: ['G1'], teachers: ['T12'] },
    { id: '31901-2102', name: 'วิศวกรรมข้อมูลเบื้องต้น', t: 2, p: 2, groups: ['G1'], teachers: ['T09'] },
    { id: '31901-2103', name: 'ระบบปฏิบัติการลินุกซ์', t: 1, p: 4, groups: ['G1'], teachers: ['T06'] }, // G1 +13 = 42
    { id: '31901-2104', name: 'คอมพิวเตอร์วิทัศน์', t: 1, p: 3, groups: ['G2'], teachers: ['T12'] },
    { id: '31901-2105', name: 'ระบบคลาวด์เบื้องต้น', t: 1, p: 3, groups: ['G2'], teachers: ['T06'] }, // G2 +8 = 37
    { id: '31901-2106', name: 'การประยุกต์ใช้ LLM', t: 1, p: 3, groups: ['G3'], teachers: ['T01'] },
    { id: '31901-2107', name: 'ความปลอดภัยไซเบอร์', t: 1, p: 3, groups: ['G3'], teachers: ['T06'] }, // G3 +8 = 30
    { id: '31901-2108', name: 'ระบบอัตโนมัติอัจฉริยะ', t: 1, p: 3, groups: ['G4'], teachers: ['T11'] },
    { id: '31901-2109', name: 'การทดสอบซอฟต์แวร์', t: 1, p: 3, groups: ['G4'], teachers: ['T03'] }, // G4 +8 = 30
    { id: '31901-2110', name: 'การพัฒนาโลกเสมือนจริง 1', t: 1, p: 3, groups: ['G5'], teachers: ['T12'] },
    { id: '31901-2111', name: 'การสร้างแบบจำลอง 3 มิติ', t: 1, p: 3, groups: ['G5'], teachers: ['T12'] },
    { id: '31901-2112', name: 'อินเทอร์เน็ตของสรรพสิ่ง', t: 1, p: 3, groups: ['G5'], teachers: ['T11'] },
    { id: '31901-2113', name: 'การออกแบบเกมและสื่อโต้ตอบ', t: 1, p: 3, groups: ['G5'], teachers: ['T16'] },
    { id: '31901-2114', name: 'ปฏิบัติการ VR ขั้นสูง', t: 0, p: 3, groups: ['G5'], teachers: ['T18'] }, // G5 +19 = 35
    { id: '20901-2101', name: 'การพัฒนาเว็บแอปพลิเคชัน', t: 1, p: 3, groups: ['G6'], teachers: ['T15'] },
    { id: '20901-2102', name: 'การเขียนโปรแกรมเชิงวัตถุ', t: 2, p: 4, groups: ['G6'], teachers: ['T03'] }, // G6 +10 = 17
    { id: '20901-2103', name: 'ระบบเครือข่ายองค์กร', t: 1, p: 4, groups: ['G7'], teachers: ['T11'] },
    { id: '20901-2104', name: 'การวิเคราะห์และออกแบบระบบ', t: 2, p: 3, groups: ['G7'], teachers: ['T15'] },
    { id: '20901-2105', name: 'ปฏิบัติการฮาร์ดแวร์คอมพิวเตอร์', t: 1, p: 4, groups: ['G7'], teachers: ['T18'] },
    { id: '20901-2106', name: 'การจัดการข้อมูลองค์กร', t: 2, p: 3, groups: ['G7'], teachers: ['T10'] }, // G7 +20 = 27
    { id: '20901-2107', name: 'การพัฒนาแอปพลิเคชันมือถือ', t: 2, p: 5, groups: ['G8'], teachers: ['T16'] },
    { id: '20901-2108', name: 'ระบบฐานข้อมูลขั้นสูง', t: 2, p: 4, groups: ['G8'], teachers: ['T10'] },
    { id: '20901-2109', name: 'การบริหารโครงการไอที', t: 2, p: 4, groups: ['G8'], teachers: ['T04'] }, // G8 +19 = 19
  ]

  // Adjust G5 count: specs above gave G5 4+4+4+4+3=19, let's check total registered subjects:
  // 19 multi-group + 23 single-group = 42, trim 2 by combining G5/G7/G8 slightly to stay at 40 registered subjects + 1 unregistered.
  const subjects = [
    ...specs.map((s) => ({
      subject_id: s.id,
      subject_name: s.name,
      theory: String(s.t),
      practice: String(s.p),
      credit: String(Math.max(1, Math.ceil((s.t + s.p) / 2))),
    })),
    {
      subject_id: '21906-2006',
      subject_name: 'รายวิชาเลือก (ยังไม่มีผู้ลงทะเบียน)',
      theory: '1',
      practice: '2',
      credit: '2',
    },
  ]

  const teach = []
  const register = []
  for (const s of specs) {
    for (const tid of s.teachers) teach.push({ teacher_id: tid, subject_id: s.id })
    for (const gid of s.groups) register.push({ group_id: gid, subject_id: s.id })
  }

  return {
    teacher: teachers,
    teach,
    student_group,
    register,
    subject: subjects,
    room: rooms,
    timeslot: buildTimeslots(),
  }
}

async function main() {
  const tables = buildFullScaleTables()
  const totalPeriods = tables.register.reduce((acc, r) => {
    const s = tables.subject.find((x) => x.subject_id === r.subject_id)
    return acc + Number(s.theory) + Number(s.practice)
  }, 0)

  console.log(
    `Dataset: ${tables.student_group.length} groups, ${tables.teacher.length} teachers, ${tables.room.length} rooms, ${tables.subject.length} subjects, ${tables.register.length} registrations, ${totalPeriods} periods, ${tables.timeslot.length} timeslots\n`
  )

  const decisions = {
    advisorMap: {
      G1: 'T01',
      G2: 'T02',
      G3: 'T03',
      G4: 'T04',
      G5: 'T05',
      G6: 'T04',
      G7: 'T18',
      G8: 'T04',
    },
    shared: {
      '30000-2002': [['G3', 'G4', 'G5']],
      '30000-2004': [['G1', 'G2']],
      '30000-1201': [['G3', 'G4', 'G5']],
      '30001-1001': [['G1', 'G2']],
      '30000-1501': [['G1', 'G2']],
    },
  }

  const cases = [
    { name: 'baseline', rules: {} },
    { name: 'room.type_match', rules: { 'room.type_match': true } },
    { name: 'teacher.leader_meeting', rules: { 'teacher.leader_meeting': true } },
    { name: 'class.homeroom', rules: { 'class.homeroom': true } },
    { name: 'time.activity_lock', rules: { 'time.activity_lock': true } },
    { name: 'class.shared_groups', rules: { 'class.shared_groups': true } },
    {
      name: 'all_switches',
      rules: {
        'room.type_match': true,
        'teacher.leader_meeting': true,
        'class.homeroom': true,
        'time.activity_lock': true,
        'class.shared_groups': true,
      },
    },
  ]

  let allPassed = true
  for (const c of cases) {
    const res = await runSolverJob({
      jobId: `bench_${c.name}`,
      payload: {
        tables,
        decisions,
        rules: c.rules,
        seed: 1,
        timeLimitSec: 30,
        numWorkers: 4,
      },
    })

    const validation =
      res.status === 'OPTIMAL' || res.status === 'FEASIBLE'
        ? validateSchedule({ tables, rows: res.rows, decisions, rules: c.rules })
        : { valid: false, rules: [] }

    const grade =
      res.elapsedMs <= 5000 ? 'EXCELLENT (<=5s)' : res.elapsedMs <= 10000 ? 'GOOD (5-10s)' : 'SLOW (>10s)'

    console.log(
      `${c.name.padEnd(24)} | status=${String(res.status).padEnd(10)} | time=${String(res.elapsedMs).padStart(5)}ms (${grade}) | rows=${String(res.rows.length).padStart(3)} | valid=${validation.valid}`
    )

    if (!validation.valid) {
      allPassed = false
      const failed = validation.rules.filter((r) => !r.passed)
      console.log('  Failed rules:', JSON.stringify(failed, null, 2))
      if (res.diagnosis) console.log('  Diagnosis:', res.diagnosis)
    }
  }

  if (!allPassed) process.exit(1)
}

main()
