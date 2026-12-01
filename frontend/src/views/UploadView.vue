<script setup>
import { ref } from 'vue'
import { UploadCloud, Trash2, CheckCircle2, Circle } from '@lucide/vue'
import { FILE_TYPES } from '../lib/fileTypes'
import { useDatasetStore } from '../stores/dataset'

const store = useDatasetStore()
const dragging = ref(false)

function onPick(e) {
  store.addFiles(e.target.files)
  e.target.value = ''
}
function onDrop(e) {
  dragging.value = false
  store.addFiles(e.dataTransfer.files)
}
function isDuplicate(entry) {
  return entry.type && store.entries.filter((e) => !e.error && e.type === entry.type).length > 1
}
</script>

<template>
  <div class="workflow-page">
    <header class="workflow-heading">
      <h1>นำเข้าข้อมูล</h1>
      <p>เลือกไฟล์ CSV หรือ Excel จากนั้นตรวจประเภทของแต่ละไฟล์ก่อนดำเนินการต่อ</p>
    </header>
    <div class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(17rem,21rem)]">
      <section class="workflow-panel">
        <label
          class="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed bg-slate-50 p-8 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary-700"
          :class="dragging ? 'border-primary-700 bg-primary-50' : 'border-slate-300 hover:bg-primary-50'"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <UploadCloud class="size-10 text-primary-700" />
          <span class="font-semibold">เลือกไฟล์หรือลากไฟล์มาวางที่นี่</span>
          <span class="text-sm text-slate-500">รองรับ .csv .xlsx .xls เลือกได้หลายไฟล์</span>
          <input type="file" class="sr-only" multiple accept=".csv,.xlsx,.xls" @change="onPick" />
        </label>
      </section>
      <section class="workflow-panel xl:col-start-2 xl:row-start-1 xl:row-span-2" aria-live="polite">
        <h2 class="text-lg font-bold text-primary-900">ความพร้อมของข้อมูล</h2>
        <progress class="mt-3 block h-2 w-full accent-primary-700" :value="FILE_TYPES.length - store.missing.length" :max="FILE_TYPES.length" aria-label="ความพร้อมของข้อมูล"></progress>
        <ul class="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
          <li v-for="t in FILE_TYPES" :key="t.id" class="flex items-center gap-2">
            <CheckCircle2 v-if="!store.missing.some((m) => m.id === t.id)" class="size-5 text-primary-700" />
            <Circle v-else class="size-5 text-slate-400" />
            <span>{{ t.label }}</span>
          </li>
        </ul>
        <RouterLink
          v-if="store.ready"
          to="/validate"
          class="mt-4 inline-block rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600"
        >
          ไปตรวจสอบข้อมูล
        </RouterLink>
        <p v-else class="mt-4 text-sm text-slate-600">ยังขาด {{ store.missing.length }} ประเภท จึงไปขั้นตอนถัดไปไม่ได้</p>
      </section>
      <section v-if="store.entries.length" class="workflow-panel xl:col-start-1">
        <h2 class="text-lg font-bold text-primary-900">ไฟล์ที่เลือก</h2>
        <ul class="mt-3 space-y-3">
          <li v-for="e in store.entries" :key="e.id" class="rounded-xl border border-slate-200 p-4">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p data-no-translate class="truncate font-semibold">{{ e.sourceName }}</p>
                <p v-if="!e.error" class="text-sm text-slate-500">
                  {{ e.sheets[e.sheetIndex].rows.length }} แถว · {{ e.sheets[e.sheetIndex].headers.length }} คอลัมน์
                </p>
              </div>
              <button class="rounded-lg p-2 hover:bg-red-50" :aria-label="`ลบ ${e.sourceName}`" @click="store.remove(e.id)">
                <Trash2 class="size-5 text-red-700" />
              </button>
            </div>

            <p v-if="e.error" role="alert" class="mt-2 rounded-lg bg-red-50 px-3 py-2 text-red-700">
              อ่านไฟล์ไม่ได้: {{ e.error }}
            </p>

            <div v-else class="mt-3 grid gap-3 sm:grid-cols-2">
              <label class="block text-sm">
                ประเภทไฟล์
                <select v-model="e.type" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                  <option value="">— เลือกประเภท —</option>
                  <option v-for="t in FILE_TYPES" :key="t.id" :value="t.id">{{ t.label }}</option>
                </select>
              </label>
              <label v-if="e.sheets.length > 1" class="block text-sm">
                แผ่นงาน
                <select v-model.number="e.sheetIndex" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                  <option v-for="(s, i) in e.sheets" :key="s.name" :value="i">{{ s.name }}</option>
                </select>
              </label>
              <p class="text-sm text-slate-600 sm:col-span-2">
                หัวตาราง: {{ e.sheets[e.sheetIndex].headers.join(', ') }}
              </p>
              <p v-if="!e.type" class="text-sm text-amber-700 sm:col-span-2">ยังไม่ได้เลือกประเภทไฟล์</p>
              <p v-else-if="isDuplicate(e)" class="text-sm text-amber-700 sm:col-span-2">
                มีไฟล์ประเภทนี้มากกว่าหนึ่งไฟล์ กรุณาตรวจสอบ
              </p>
            </div>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>