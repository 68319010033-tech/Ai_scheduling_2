export const RULE_CATALOG = [
  {
    id: 'room.type_match',
    name: 'จับคู่ประเภทห้องเรียนให้ตรงกับรายวิชา',
    description: 'เลือกห้องทฤษฎีหรือห้องปฏิบัติการให้สอดคล้องกับคาบเริ่มต้นของรายวิชาและคงห้องเดิมตลอดคาบต่อเนื่อง',
    category: 'room',
    defaultEnabled: true,
    supported: true,
  },
  {
    id: 'teacher.leader_meeting',
    name: 'งดสอนช่วงประชุมหัวหน้างาน (วันอังคาร คาบ 8)',
    description: 'ครูผู้สอนที่มีบทบาทหัวหน้างาน/ผู้บริหารจะไม่ถูกจัดสอนในวันอังคาร คาบ 8',
    category: 'teacher',
    defaultEnabled: false,
    supported: true,
  },
  {
    id: 'class.homeroom',
    name: 'จัดคาบโฮมรูมอย่างน้อย 1 คาบต่อสัปดาห์',
    description: 'จัดคาบโฮมรูมให้ทุกกลุ่มเรียนกับครูที่ปรึกษาตามที่กำหนดไว้ (ไม่ระบุห้องเรียน)',
    category: 'class',
    defaultEnabled: false,
    supported: true,
  },
  {
    id: 'time.activity_lock',
    name: 'ล็อกคาบกิจกรรมพัฒนาผู้เรียน (วันพุธ คาบ 8–9)',
    description: 'ล็อกรายวิชากิจกรรม (เช่น 30000-2002, 30000-2004 หรือชื่อที่มีคำว่า กิจกรรม) ไว้ที่วันพุธ คาบ 8–9',
    category: 'time',
    defaultEnabled: false,
    supported: true,
  },
  {
    id: 'class.shared_groups',
    name: 'อนุญาตให้จัดเรียนร่วมระหว่างกลุ่มเรียน',
    description: 'รวมกลุ่มเรียนตามการตัดสินใจที่บันทึกไว้ให้เรียนพร้อมกัน นับภาระสอนของครูเพียงครั้งเดียว',
    category: 'class',
    defaultEnabled: false,
    supported: true,
  },
]

export const RULE_IDS = new Set(RULE_CATALOG.map((r) => r.id))

/**
 * Normalize rules input from either an HTTP map ({ "class.homeroom": true })
 * or an RTDB-safe array (["class.homeroom"]).
 */
export function normalizeRulesMap(input) {
  const map = {}
  for (const rule of RULE_CATALOG) {
    map[rule.id] = false
  }
  if (Array.isArray(input)) {
    for (const id of input) {
      if (RULE_IDS.has(id)) map[id] = true
    }
    return map
  }
  if (input && typeof input === 'object') {
    for (const [id, enabled] of Object.entries(input)) {
      if (RULE_IDS.has(id)) map[id] = Boolean(enabled)
    }
  }
  return map
}

export function rulesMapToEnabledList(rulesMap) {
  return Object.entries(rulesMap || {})
    .filter(([id, enabled]) => RULE_IDS.has(id) && Boolean(enabled))
    .map(([id]) => id)
}
