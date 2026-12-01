export const FILE_TYPES = [
  { id: 'teacher', label: 'ครู', required: ['teacher_id', 'teacher_name'], optional: ['role'], key: ['teacher_id'], ints: [] },
  { id: 'room', label: 'ห้อง', required: ['room_id', 'room_name', 'room_type'], optional: [], key: ['room_id'], ints: [] },
  { id: 'student_group', label: 'กลุ่มการเรียน', required: ['group_id', 'group_name'], optional: ['student_count', 'advisor'], key: ['group_id'], ints: ['student_count'] },
  { id: 'subject', label: 'รายวิชา', required: ['subject_id', 'subject_name', 'theory', 'practice', 'credit'], optional: [], key: ['subject_id'], ints: ['theory', 'practice'] },
  { id: 'teach', label: 'ครูผู้สอนรายวิชา (teach)', required: ['teacher_id', 'subject_id'], optional: [], key: ['teacher_id', 'subject_id'], ints: [] },
  { id: 'register', label: 'การลงทะเบียน (register)', required: ['group_id', 'subject_id'], optional: [], key: ['group_id', 'subject_id'], ints: [] },
  { id: 'timeslot', label: 'คาบเรียน', required: ['timeslot_id', 'day', 'period', 'start', 'end'], optional: [], key: ['timeslot_id'], ints: ['timeslot_id', 'period'] },
]

// เดาประเภทจากหัวตาราง: ต้องมีคอลัมน์ required ครบ (หรืออย่างน้อย 2 คอลัมน์)
export function suggestType(headers) {
  const have = new Set(headers.map((h) => h.trim().toLowerCase()))
  let best = { id: '', score: 0 }
  for (const t of FILE_TYPES) {
    const hit = t.required.filter((c) => have.has(c)).length
    const full = hit === t.required.length
    if (!full && hit < 2) continue
    const score = full ? 10 * hit - (have.size - hit) : hit
    if (score > best.score) best = { id: t.id, score }
  }
  return best.id
}