import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { FILE_TYPES, suggestType } from '../lib/fileTypes'
import { readFile } from '../lib/parseFile'

export const useDatasetStore = defineStore('dataset', () => {
  const entries = ref([]) // { id, sourceName, sheets, sheetIndex, type, error }
  const history = ref([])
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
   }
  const tables = computed(() => {
    const out = {}
    for (const t of FILE_TYPES) {
      const e = entries.value.find((x) => !x.error && x.type === t.id)
      if (e) {
        const s = e.sheets[e.sheetIndex]
        out[t.id] = { sourceName: e.sourceName, headers: s.headers, rows: s.rows }
      }
    }
    return out
  })
  function editCell(type, row, col, value) {
    const r = tables.value[type]?.rows[row]
    if (!r || r[col] === value) return
    history.value.push({ type, row, col, old: r[col] })
    r[col] = value
  }
  function undo() {
    const h = history.value.pop()
    if (h) tables.value[h.type].rows[h.row][h.col] = h.old
  }
  const missing = computed(() =>
    FILE_TYPES.filter((t) => !entries.value.some((e) => !e.error && e.type === t.id)),
  )
  const ready = computed(() => missing.value.length === 0)

  return { entries, addFiles, remove, missing, ready, tables, history, editCell, undo }
})