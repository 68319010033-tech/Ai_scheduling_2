import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '../lib/api'
import { buildCells, mastersFromTables } from '../lib/timetable'

export const useScheduleStore = defineStore('schedule', () => {
  const scheduleId = ref('')
  const events = ref([])
  let loadVersion = 0
  const rows = ref([])
  const masters = ref(null)
  const tables = ref(null) // ตารางข้อมูลของชุดที่ใช้สร้างตารางสอนนี้
  const latePeriodNotices = ref([])
  const analytics = ref(null)
  const appliedRules = ref({})
  const loading = ref(false)
  const error = ref('')

  async function load(id) {
    if (!id || (id === scheduleId.value && masters.value && !loading.value)) return
    const version = ++loadVersion
    loading.value = true
    error.value = ''
    latePeriodNotices.value = []
    analytics.value = null
    appliedRules.value = {}
    try {
      const data = await api.getSchedule(id)
      let m = data.masters
      let t = null
      if (!m) {
        // backend ไม่ส่งชื่อมา ต้องโหลดจากชุดข้อมูลต้นทาง ไม่ใช้ไฟล์ที่อัปโหลดอยู่
        const ds = await api.getDataset(data.datasetId)
        t = ds.tables
        m = mastersFromTables(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, { rows: v }])))
        m.subjects.HOMEROOM ??= 'กิจกรรมโฮมรูม'
      }
      if (version !== loadVersion) return
      events.value = data.events ?? []
      rows.value = data.rows
      tables.value = t
      masters.value = m
      latePeriodNotices.value = Array.isArray(data.latePeriodNotices) ? data.latePeriodNotices : []
      analytics.value = data.analytics ?? null
      appliedRules.value = data.rules ?? {}
      scheduleId.value = id
    } catch (e) {
      if (version !== loadVersion) return
      events.value = []
      rows.value = []
      tables.value = null
      masters.value = null
      scheduleId.value = ''
      error.value = e.message
    } finally {
      if (version === loadVersion) loading.value = false
    }
  }
  const cells = computed(() => (masters.value ? buildCells(rows.value, masters.value, events.value) : []))

  function applyEdit(result) {
    if (result.scheduleId !== scheduleId.value || !result.saved) return
    events.value = result.events
    rows.value = result.rows
    analytics.value = result.analytics
    latePeriodNotices.value = result.latePeriodNotices ?? []
  }

  return { events, applyEdit, scheduleId, rows, masters, tables, latePeriodNotices, analytics, appliedRules, loading, error, cells, load }
})