import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { FILE_TYPES, suggestType } from '../lib/fileTypes'
import { readFile } from '../lib/parseFile'
import * as api from '../lib/api'

export const useDatasetStore = defineStore('dataset', () => {
  const entries = ref([]) // { id, sourceName, sheets, sheetIndex, type, error }
  const history = ref([])
    const datasetId = ref('')
  const datasetVersion = ref(0)
  const saving = ref(false)
  const saveError = ref('')
  let seq = 0

  async function addFiles(fileList) {
    for (const file of fileList) {
      const entry = { id: ++seq, sourceName: file.name, sheets: [], sheetIndex: 0, type: '', error: '' }
      try {
        entry.sheets = await readFile(file)
        entry.type = suggestType(entry.sheets[0].headers, file.name)
      } catch (e) {
        entry.error = e.message || 'อ่านไฟล์ไม่สำเร็จ'
      }
      entries.value.push(entry)
    }
  }
  function remove(id) {
    entries.value = entries.value.filter((e) => e.id !== id)
      history.value = []
      datasetId.value = ''
   }
  const tables = computed(() => {
    const out = {}
    for (const t of FILE_TYPES) {
      const e = entries.value.find((x) => !x.error && x.type === t.id)
      if (e) {
        const s = e.sheets[e.sheetIndex]
        out[t.id] = { sourceName: e.sourceName, sheet: s.name, headers: s.headers, rows: s.rows }
      }
    }
    return out
  })
  function editCell(type, row, col, value) {
    const r = tables.value[type]?.rows[row]
    if (!r || r[col] === value) return
    history.value.push({ type, row, col, old: r[col] })
    r[col] = value
    datasetId.value = '' // แก้ข้อมูลแล้ว ต้องยืนยันส่งใหม่
  }
  function undo() {
    const h = history.value.pop()
    if (h) {
      tables.value[h.type].rows[h.row][h.col] = h.old
      datasetId.value = ''
    }
   }
  async function saveToServer() {
    saving.value = true
    saveError.value = ''
    try {
      const files = FILE_TYPES.map((t) => {
        const tb = tables.value[t.id]
        return { type: t.id, sourceName: tb.sourceName, sheet: tb.sheet, headers: tb.headers, rows: tb.rows }
      })
      const res = await api.importDataset(files)
      datasetId.value = res.datasetId
      datasetVersion.value = res.version
    } catch (e) {
      saveError.value = e.message
    } finally {
      saving.value = false
    }
  }
  
  const missing = computed(() =>
    FILE_TYPES.filter((t) => !entries.value.some((e) => !e.error && e.type === t.id)),
  )
  const ready = computed(() => missing.value.length === 0)

   return { entries, addFiles, remove, missing, ready, tables, history, editCell, undo, datasetId, datasetVersion, saving, saveError, saveToServer }
})