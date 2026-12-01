import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { FILE_TYPES, suggestType } from '../lib/fileTypes'
import { readFile } from '../lib/parseFile'

export const useDatasetStore = defineStore('dataset', () => {
  const entries = ref([]) // { id, sourceName, sheets, sheetIndex, type, error }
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
  }
  const missing = computed(() =>
    FILE_TYPES.filter((t) => !entries.value.some((e) => !e.error && e.type === t.id)),
  )
  const ready = computed(() => missing.value.length === 0)

  return { entries, addFiles, remove, missing, ready }
})