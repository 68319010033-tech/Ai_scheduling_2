import { computed } from 'vue'
import { isMock } from './api'
import { useDatasetStore } from '../stores/dataset'
import { useJobStore } from '../stores/job'
import { useScheduleStore } from '../stores/schedule'

// อ่านข้อมูลให้หน้า /export และ modal พิมพ์ ใช้ชื่อ field เดียวกับ TimetableView.vue
// ยังเดาอยู่ 1 จุด: dataset.tables (รูปแบบ { teacher: { rows }, ... } หรือเป็น array ตรงๆ ก็ได้)
export function useScheduleSource() {
  const dataset = useDatasetStore()
  const job = useJobStore()
  const schedule = useScheduleStore()

  const scheduleId = computed(() => job.scheduleId || (isMock ? 'mock-schedule' : ''))
  const scheduleRows = computed(() => schedule.rows ?? [])
  const tables = computed(() =>
    Object.fromEntries(
      Object.entries(schedule.tables ?? dataset.tables ?? {}).map(([k, v]) => [k, Array.isArray(v) ? v : (v?.rows ?? [])]),
    ),
  )

  // เปิด /export ตรงๆ โดยยังไม่เคยเปิดหน้าตารางสอน ต้องโหลดผลลัพธ์ก่อน
  async function ensureLoaded() {
    if (scheduleId.value) await schedule.load(scheduleId.value) // load ข้ามให้เองถ้าโหลดแล้ว
  }

  return { scheduleId, scheduleRows, tables, ensureLoaded }
}