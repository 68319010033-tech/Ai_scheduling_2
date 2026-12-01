import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '../lib/api'
import { buildCells, mastersFromTables } from '../lib/timetable'
import { useDatasetStore } from './dataset'

export const useScheduleStore = defineStore('schedule', () => {
  const scheduleId = ref('')
  const rows = ref([])
  const masters = ref(null)
  const loading = ref(false)
  const error = ref('')

  async function load(id) {
    if (!id || (id === scheduleId.value && masters.value)) return
    loading.value = true
    error.value = ''
    try {
      const data = await api.getSchedule(id)
      rows.value = data.rows
      masters.value = data.masters ?? mastersFromTables(useDatasetStore().tables)
      scheduleId.value = id
    } catch (e) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }
  const cells = computed(() => (masters.value ? buildCells(rows.value, masters.value) : []))

  return { scheduleId, rows, masters, loading, error, cells, load }
})