export function buildTimeslots() {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
  const rows = []
  let idx = 1
  for (const day of days) {
    for (let p = 1; p <= 12; p++) {
      const startHour = 7 + p
      rows.push({
        timeslot_id: `TS${String(idx).padStart(2, '0')}`,
        day,
        period: String(p),
        start: `${String(startHour).padStart(2, '0')}:00`,
        end: `${String(startHour + 1).padStart(2, '0')}:00`,
      })
      idx += 1
    }
  }
  return rows
}

export function buildSampleFiles() {
  return [
    {
      type: 'teacher',
      sourceName: 'teacher.csv',
      headers: ['teacher_id', 'teacher_name', 'role'],
      rows: [
        { teacher_id: 'T01', teacher_name: 'ครูสมชาย ใจดี ', role: 'หัวหน้าแผนก' },
        { teacher_id: 'T02', teacher_name: 'ครูสมหญิง รักเรียน', role: 'ครูผู้สอน' },
        { teacher_id: 'T03', teacher_name: 'ครูมานะ พากเพียร', role: 'ครูผู้สอน' },
      ],
    },
    {
      type: 'subject',
      sourceName: 'subject.csv',
      headers: ['subject_id', 'subject_name', 'theory', 'practice', 'credit'],
      rows: [
        { subject_id: '31901-2002', subject_name: 'การเขียนโปรแกรมปัญญาประดิษฐ์', theory: '1.0', practice: '2.0', credit: '2' },
        { subject_id: '30000-1201', subject_name: 'ภาษาอังกฤษเพื่อการสื่อสาร', theory: '2', practice: '0', credit: '2' },
        { subject_id: '31901-2006', subject_name: 'ปฏิบัติการฐานข้อมูล', theory: '0', practice: '3', credit: '2' },
        { subject_id: '30000-2002', subject_name: 'กิจกรรมองค์การวิชาชีพ', theory: '0', practice: '2', credit: '0' },
      ],
    },
    {
      type: 'teach',
      sourceName: 'teach.csv',
      headers: ['teacher_id', 'subject_id'],
      rows: [
        { teacher_id: 'T01', subject_id: '31901-2002' },
        { teacher_id: 'T01', subject_id: '31901-2002' }, // intentional duplicate for cleansing test
        { teacher_id: 'T02', subject_id: '30000-1201' },
        { teacher_id: 'T03', subject_id: '31901-2006' },
        { teacher_id: 'T02', subject_id: '30000-2002' },
      ],
    },
    {
      type: 'student_group',
      sourceName: 'student_group.csv',
      headers: ['group_id', 'group_name', 'student_count', 'advisor'],
      rows: [
        { group_id: 'G1', group_name: 'ปวส.1/1 เทคโนโลยีปัญญาประดิษฐ์', student_count: '24.0', advisor: 'ครูสมชาย ใจดี' },
        { group_id: 'G2', group_name: 'ปวส.1/2 เทคโนโลยีปัญญาประดิษฐ์', student_count: '22', advisor: 'ครูสมหญิง รักเรียน' },
      ],
    },
    {
      type: 'register',
      sourceName: 'register.csv',
      headers: ['group_id', 'subject_id'],
      rows: [
        { group_id: 'G1', subject_id: '31901-2002' },
        { group_id: 'G1', subject_id: '30000-1201' },
        { group_id: 'G1', subject_id: '31901-2006' },
        { group_id: 'G1', subject_id: '30000-2002' },
        { group_id: 'G2', subject_id: '31901-2002' },
        { group_id: 'G2', subject_id: '30000-1201' },
        { group_id: 'G2', subject_id: '31901-2006' },
        { group_id: 'G2', subject_id: '30000-2002' },
      ],
    },
    {
      type: 'room',
      sourceName: 'room.csv',
      headers: ['room_id', 'room_name', 'room_type'],
      rows: [
        { room_id: 'R10401', room_name: 'ห้องบรรยาย 10401', room_type: 'ทฤษฎี ' },
        { room_id: 'R5306', room_name: 'ห้องปฏิบัติการคอมพิวเตอร์ 5306', room_type: 'ปฏิบัติการคอมพิวเตอร์' },
        { room_id: 'R5307', room_name: 'ห้องปฏิบัติการ AI 5307', room_type: 'AI Lab' },
      ],
    },
    {
      type: 'timeslot',
      sourceName: 'timeslot.csv',
      headers: ['timeslot_id', 'day', 'period', 'start', 'end'],
      rows: buildTimeslots(),
    },
  ]
}

export function buildImpossibleTables() {
  // Only 2 non-lunch slots available on Monday, but G1 needs 4 periods!
  return {
    teacher: [{ teacher_id: 'T01', teacher_name: 'ครูหนึ่ง', role: 'ครูผู้สอน' }],
    subject: [{ subject_id: 'S01', subject_name: 'วิชาทดสอบ', theory: '2', practice: '2', credit: '3' }],
    teach: [{ teacher_id: 'T01', subject_id: 'S01' }],
    student_group: [{ group_id: 'G1', group_name: 'กลุ่ม 1', student_count: '20', advisor: 'ครูหนึ่ง' }],
    register: [{ group_id: 'G1', subject_id: 'S01' }],
    room: [{ room_id: 'R101', room_name: 'ห้อง 101', room_type: 'ทฤษฎี' }],
    timeslot: [
      { timeslot_id: 'TS01', day: 'Mon', period: '1', start: '08:00', end: '09:00' },
      { timeslot_id: 'TS02', day: 'Mon', period: '2', start: '09:00', end: '10:00' },
    ],
  }
}
