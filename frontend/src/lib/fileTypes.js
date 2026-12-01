// TODO: แก้ id / label / keywords ให้ตรงกับ 7 ประเภทไฟล์ในโจทย์จริง
export const FILE_TYPES = [
  { id: 'groups', label: 'กลุ่มการเรียน', keywords: ['group', 'กลุ่ม'] },
  { id: 'subjects', label: 'รายวิชา', keywords: ['subject', 'วิชา'] },
  { id: 'teachers', label: 'ครูผู้สอน', keywords: ['teacher', 'ครู'] },
  { id: 'rooms', label: 'ห้องเรียน', keywords: ['room', 'ห้อง'] },
  { id: 'registrations', label: 'การลงทะเบียน', keywords: ['registration', 'ลงทะเบียน'] },
  { id: 'timeslots', label: 'คาบเรียน', keywords: ['timeslot', 'slot', 'คาบ'] },
  { id: 'teacher_subjects', label: 'ครูประจำวิชา', keywords: ['teacher_subject', 'ครูประจำวิชา'] },
]

export function suggestType(headers, sourceName) {
  const text = [...headers, sourceName].join(' ').toLowerCase()
  let best = { id: '', score: 0 }
  for (const t of FILE_TYPES) {
    const score = t.keywords.filter((k) => text.includes(k.toLowerCase())).length
    if (score > best.score) best = { id: t.id, score }
  }
  return best.id
}