<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { TriangleAlert, CircleAlert, CircleCheck, Undo2, Search, ArrowRight } from '@lucide/vue'
import { FILE_TYPES } from '../lib/fileTypes'
import { validateTables } from '../lib/validate'
import { useDatasetStore } from '../stores/dataset'
import SaveName from '../components/SaveName.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import SavedList from '../components/SavedList.vue'
import { deleteDataset, isMock, listDatasets, saveDataset } from '../lib/api'

const PAGE_SIZE = 50
const store = useDatasetStore()
const router = useRouter()

async function proceed() {
  if (!store.datasetId) {
    await store.saveToServer()
    if (pendingSuggestions.value.length) return
  }
  if (store.datasetId) router.push('/generate')
}

async function saveNamed(name) {
  if (!store.datasetId) await store.saveToServer()
  const id = store.datasetId
  if (!id) throw new Error(store.saveError || 'ส่งข้อมูลไม่สำเร็จ')
  await saveDataset(id, name)
  refreshKey.value++
  return id
}

const selectedSuggestions = ref([])
const pendingSuggestions = computed(() =>
  store.datasetId ? store.suggestions.filter((item) => item.status === 'pending') : [],
)
const allSuggestionsSelected = computed(() =>
  pendingSuggestions.value.length > 0 && pendingSuggestions.value.every((item) => selectedSuggestions.value.includes(item.id)),
)
function toggleAllSuggestions(event) {
  selectedSuggestions.value = event.target.checked ? pendingSuggestions.value.map((item) => item.id) : []
}
watch(() => [store.datasetId, store.datasetVersion], () => { selectedSuggestions.value = [] })

async function applySelected() {
  await store.confirmSuggestions(selectedSuggestions.value)
  selectedSuggestions.value = []
}

const refreshKey = ref(0)
const loadSaved = async () => (await listDatasets()).datasets
const confirmation = ref(null)

async function openSaved(id) {
  if (store.entries.length && !await confirmation.value.ask({
    title: 'เปิดชุดข้อมูลที่บันทึกไว้',
    message: 'ข้อมูลที่เปิดอยู่จะถูกแทนที่ ต้องการเปิดชุดที่เลือกหรือไม่?',
    confirmText: 'เปิดชุดข้อมูล',
  })) return

  await store.openSaved(id)
  page.value = 0
  search.value = ''
  issueSearch.value = ''
}

const activeType = ref(FILE_TYPES[0].id)
const search = ref('')
const errorsOnly = ref(false)
const page = ref(0)
const showAll = ref(false)
const issueFilter = ref('all')
const issueSearch = ref('')

const issues = computed(() => validateTables(store.tables))
const errorCount = computed(() => issues.value.filter((i) => i.severity === 'error').length)
const warningCount = computed(() => issues.value.filter((i) => i.severity === 'warning').length)
const counts = computed(() => {
  const result = Object.fromEntries(FILE_TYPES.map((t) => [t.id, { error: 0, warning: 0 }]))
  for (const issue of issues.value) {
    if (result[issue.type]) result[issue.type][issue.severity]++
  }
  return result
})

const readyFiles = computed(() =>
  FILE_TYPES.filter((t) => store.tables[t.id] && counts.value[t.id].error === 0).length,
)
const registrations = computed(() => store.tables.register?.rows.length ?? 0)
const allReady = computed(() => readyFiles.value === FILE_TYPES.length && errorCount.value === 0)
const typeLabel = (id) => FILE_TYPES.find((t) => t.id === id)?.label ?? id

const sortedIssues = computed(() =>
  [...issues.value].sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1,
  ),
)
const filteredIssues = computed(() => {
  const q = issueSearch.value.trim().toLowerCase()
  return sortedIssues.value.filter((item) => {
    if (issueFilter.value !== 'all' && item.severity !== issueFilter.value) return false
    if (!q) return true
    return [typeLabel(item.type), item.col, item.message, item.row >= 0 ? String(item.row + 2) : '']
      .join(' ')
      .toLowerCase()
      .includes(q)
  })
})
const shownIssues = computed(() =>
  showAll.value ? filteredIssues.value : filteredIssues.value.slice(0, 30),
)

const table = computed(() => store.tables[activeType.value])
const cellInfo = computed(() => {
  const cells = new Map()
  const errorRows = new Set()

  for (const issue of issues.value) {
    if (issue.type !== activeType.value || issue.row < 0) continue
    const key = `${issue.row}|${issue.col}`
    if (cells.get(key) !== 'error') cells.set(key, issue.severity)
    if (issue.severity === 'error') errorRows.add(issue.row)
  }
  return { cells, errorRows }
})

const rowIndexes = computed(() => {
  const currentTable = table.value
  if (!currentTable) return []

  const q = search.value.trim().toLowerCase()
  const indexes = []
  currentTable.rows.forEach((row, index) => {
    if (errorsOnly.value && !cellInfo.value.errorRows.has(index)) return
    if (q && !currentTable.headers.some((header) =>
      String(row[header] ?? '').toLowerCase().includes(q),
    )) return
    indexes.push(index)
  })
  return indexes
})

const pageCount = computed(() => Math.max(1, Math.ceil(rowIndexes.value.length / PAGE_SIZE)))
const pageRows = computed(() =>
  rowIndexes.value.slice(page.value * PAGE_SIZE, (page.value + 1) * PAGE_SIZE),
)
const pageStart = computed(() => rowIndexes.value.length ? page.value * PAGE_SIZE + 1 : 0)
const pageEnd = computed(() => Math.min((page.value + 1) * PAGE_SIZE, rowIndexes.value.length))

watch([search, errorsOnly, activeType], () => { page.value = 0 })
watch(pageCount, (count) => {
  if (page.value >= count) page.value = Math.max(0, count - 1)
})

function selectTab(id) {
  activeType.value = id
  page.value = 0
}

async function goTo(issue) {
  activeType.value = issue.type
  search.value = ''
  errorsOnly.value = false
  if (issue.row < 0) return

  page.value = Math.floor(issue.row / PAGE_SIZE)
  await nextTick()
  const element = document.querySelector(`[data-cell="${issue.row}|${issue.col}"]`)
  element?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  element?.focus()
}

function onEdit(row, column, event) {
  store.editCell(activeType.value, row, column, event.target.value.trim())
}

const cellClass = (row, header) => {
  const severity = cellInfo.value.cells.get(`${row}|${header}`)
  if (severity === 'error') return 'border-red-300 bg-red-50 text-red-950 focus:border-red-500 focus:ring-2 focus:ring-red-100'
  if (severity === 'warning') return 'border-amber-300 bg-amber-50 text-amber-950 focus:border-amber-500 focus:ring-2 focus:ring-amber-100'
  return 'border-slate-200 bg-white text-slate-800 hover:border-primary-300 focus:border-primary-500 focus:ring-2 focus:ring-primary-100'
}

function selectIssueFilter(value) {
  issueFilter.value = value
  showAll.value = false
}
</script>

<template>
  <main class="mx-auto w-full max-w-[1600px] space-y-6 pb-10">
    <ConfirmDialog ref="confirmation" />

    <header class="space-y-2">
      <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary-700">
        <span class="size-1.5 rounded-full bg-primary-600"></span>
        Data quality
      </div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">ตรวจสอบและแก้ไขข้อมูล</h1>
      <p class="max-w-3xl text-sm leading-6 text-slate-500 sm:text-base">
        ตรวจดูข้อผิดพลาดจากไฟล์ต้นทาง แก้ไขในตาราง แล้วบันทึกชุดข้อมูลก่อนเริ่มจัดตารางสอน
      </p>
    </header>

    <section v-if="store.saveError" role="alert"
      class="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <CircleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div class="min-w-0">
        <p class="font-semibold">ดำเนินการไม่สำเร็จ</p>
        <p class="mt-1">{{ store.saveError }}</p>
      </div>
    </section>

    <section v-if="!store.entries.length"
      class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div class="mx-auto max-w-xl py-5 text-center">
        <div class="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-50 text-primary-700">
          <Search class="size-7" aria-hidden="true" />
        </div>
        <h2 class="mt-4 text-xl font-bold text-slate-900">ยังไม่มีชุดข้อมูลให้ตรวจสอบ</h2>
        <p class="mt-2 text-sm leading-6 text-slate-500">
          เริ่มจากนำเข้าไฟล์ข้อมูล หรือเปิดชุดข้อมูลที่เคยบันทึกไว้
        </p>
        <RouterLink to="/upload"
          class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-800">
          ไปหน้านำเข้าข้อมูล <ArrowRight class="size-4" aria-hidden="true" />
        </RouterLink>
      </div>
      <div v-if="!isMock" class="mt-6 border-t border-slate-100 pt-5">
        <SavedList title="ชุดข้อมูลที่บันทึกไว้" :load="loadSaved" :open="openSaved" :remove="deleteDataset" />
      </div>
    </section>

    <template v-else>
      <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite">
        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p class="text-sm font-medium text-slate-500">ไฟล์ที่ผ่านการตรวจ</p>
          <p class="mt-2 text-3xl font-bold tabular-nums text-slate-900">{{ readyFiles }}<span class="ml-1 text-base font-semibold text-slate-400">/ {{ FILE_TYPES.length }}</span></p>
          <div class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div class="h-full rounded-full bg-emerald-600 transition-[width]" :style="{ width: `${readyFiles / FILE_TYPES.length * 100}%` }"></div>
          </div>
        </article>
        <article class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p class="text-sm font-medium text-slate-500">รายการลงทะเบียน</p>
          <p class="mt-2 text-3xl font-bold tabular-nums text-slate-900">{{ registrations.toLocaleString('th-TH') }}</p>
          <p class="mt-1 text-xs text-slate-400">จำนวนแถวในไฟล์ลงทะเบียน</p>
        </article>
        <article class="rounded-2xl border border-red-200 bg-red-50/70 p-4">
          <p class="text-sm font-medium text-red-700">ข้อผิดพลาดที่ต้องแก้</p>
          <p class="mt-2 text-3xl font-bold tabular-nums text-red-800">{{ errorCount.toLocaleString('th-TH') }}</p>
          <p class="mt-1 text-xs text-red-700/80">รายการที่ขัดขวางการยืนยันข้อมูล</p>
        </article>
        <article class="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <p class="text-sm font-medium text-amber-800">คำเตือนที่ควรตรวจ</p>
          <p class="mt-2 text-3xl font-bold tabular-nums text-amber-900">{{ warningCount.toLocaleString('th-TH') }}</p>
          <p class="mt-1 text-xs text-amber-800/80">ควรตรวจสอบก่อนนำไปจัดตาราง</p>
        </article>
      </section>

      <section class="rounded-2xl border p-4 sm:p-5"
        :class="allReady ? 'border-emerald-200 bg-emerald-50' : errorCount ? 'border-red-200 bg-red-50/70' : 'border-amber-200 bg-amber-50/70'">
        <div class="flex items-start gap-3">
          <CircleCheck v-if="allReady" class="mt-0.5 size-6 shrink-0 text-emerald-700" aria-hidden="true" />
          <CircleAlert v-else-if="errorCount" class="mt-0.5 size-6 shrink-0 text-red-700" aria-hidden="true" />
          <TriangleAlert v-else class="mt-0.5 size-6 shrink-0 text-amber-700" aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <h2 class="font-bold" :class="allReady ? 'text-emerald-900' : errorCount ? 'text-red-900' : 'text-amber-900'">
              {{ allReady ? 'ข้อมูลพร้อมสำหรับขั้นตอนถัดไป' : errorCount ? 'พบข้อมูลที่ต้องแก้ไขก่อน' : 'ตรวจสอบคำเตือนก่อนดำเนินการ' }}
            </h2>
            <p class="mt-1 text-sm leading-6" :class="allReady ? 'text-emerald-800' : errorCount ? 'text-red-800' : 'text-amber-800'">
              {{ allReady
                ? (warningCount ? `ไม่พบข้อผิดพลาด แต่ยังมีคำเตือน ${warningCount} รายการ` : 'ทุกไฟล์ผ่านการตรวจสอบแล้ว คุณสามารถบันทึกชุดข้อมูลและไปจัดตารางสอนได้')
                : `ตรวจแล้ว ${readyFiles} จาก ${FILE_TYPES.length} ไฟล์ · คลิกรายการปัญหาด้านล่างเพื่อไปยังตำแหน่งที่ต้องแก้` }}
            </p>
          </div>
          <span class="hidden shrink-0 rounded-full bg-white/80 px-3 py-1 text-xs font-bold sm:inline-flex"
            :class="allReady ? 'text-emerald-800' : errorCount ? 'text-red-800' : 'text-amber-800'">
            {{ allReady ? 'พร้อม' : 'รอตรวจแก้' }}
          </span>
        </div>
        <div v-if="store.ready && errorCount && !store.datasetId && !isMock" class="mt-4 border-t border-red-200/70 pt-4">
          <p class="text-sm text-red-800">ขอคำแนะนำจากเซิร์ฟเวอร์เพื่อดูว่ามีข้อมูลใดที่ระบบเสนอให้แก้ไขได้</p>
          <button type="button" class="mt-3 min-h-10 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-800 transition hover:bg-red-100 disabled:opacity-50"
            :disabled="store.saving" @click="store.saveToServer()">
            {{ store.saving ? 'กำลังตรวจคำแนะนำ…' : 'ตรวจคำแนะนำการแก้ไข' }}
          </button>
        </div>
      </section>

      <section v-if="pendingSuggestions.length" class="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 sm:p-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-sky-700">Suggested changes</p>
            <h2 class="mt-1 text-lg font-bold text-slate-900">คำแนะนำจากระบบ ({{ pendingSuggestions.length }})</h2>
            <p class="mt-1 text-sm text-slate-600">ตรวจดูค่าก่อนและเลือกเฉพาะรายการที่ต้องการยืนยัน ระบบจะไม่แก้ข้อมูลให้เองจนกว่าคุณจะเลือก</p>
          </div>
          <span class="rounded-full bg-white px-3 py-1 text-xs font-semibold text-sky-800">ต้องยืนยันเอง</span>
        </div>
        <label class="mt-4 inline-flex min-h-10 cursor-pointer items-center gap-3 text-sm font-semibold text-slate-700">
          <input type="checkbox" class="size-4 accent-primary-700" :checked="allSuggestionsSelected"
            :indeterminate="selectedSuggestions.length > 0 && !allSuggestionsSelected"
            :disabled="store.saving" @change="toggleAllSuggestions" />
          <span>เลือกทั้งหมด</span>
        </label>
        <ul class="mt-1 max-h-80 space-y-2 overflow-y-auto">
          <li v-for="item in pendingSuggestions" :key="item.id" class="rounded-xl border border-sky-100 bg-white p-3">
            <label class="flex cursor-pointer items-start gap-3">
              <input v-model="selectedSuggestions" type="checkbox" :value="item.id" :disabled="store.saving" class="mt-1 size-4 accent-primary-700" />
              <span class="min-w-0 flex-1 text-sm text-slate-700">
                <span class="font-semibold text-slate-900">{{ item.sourceName }} · แถว {{ item.row }} · {{ item.column }}</span>
                <span class="mt-1 block">{{ item.reason }}</span>
                <span v-if="item.column !== '*'" class="mt-2 grid gap-2 sm:grid-cols-2">
                  <span class="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">ค่าเดิม: {{ JSON.stringify(item.originalValue) }}</span>
                  <span class="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">ค่าที่เสนอ: {{ JSON.stringify(item.proposedValue) }}</span>
                </span>
              </span>
            </label>
          </li>
        </ul>
        <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sky-200 pt-4">
          <p class="text-sm text-slate-600">เลือกแล้ว {{ selectedSuggestions.length }} / {{ pendingSuggestions.length }} รายการ</p>
          <button type="button" class="min-h-10 rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="store.saving || !selectedSuggestions.length" @click="applySelected">
            {{ store.saving ? 'กำลังยืนยัน…' : 'ยืนยันรายการที่เลือก' }}
          </button>
        </div>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-primary-700">Your data files</p>
            <h2 class="mt-1 text-lg font-bold text-slate-900">เลือกไฟล์ที่ต้องการตรวจสอบ</h2>
            <p class="mt-1 text-sm text-slate-500">เลือกประเภทไฟล์เพื่อเปิดตารางและแก้ไขข้อมูลด้านล่าง</p>
          </div>
          <p class="text-sm font-semibold text-slate-600">{{ readyFiles }} / {{ FILE_TYPES.length }} ผ่านการตรวจ</p>
        </div>

        <div class="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          <button v-for="type in FILE_TYPES" :key="type.id" type="button"
            class="rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            :class="activeType === type.id ? 'border-primary-500 bg-primary-50 shadow-sm ring-1 ring-primary-200' : 'border-slate-200 bg-white hover:border-primary-300 hover:bg-slate-50'"
            :aria-pressed="activeType === type.id" @click="selectTab(type.id)">
            <span class="flex items-start justify-between gap-2">
              <span class="min-w-0">
                <span class="block truncate text-sm font-bold text-slate-900">{{ type.label }}</span>
                <span class="mt-1 block truncate text-xs text-slate-500">{{ store.tables[type.id]?.sourceName || 'ยังไม่มีไฟล์' }}</span>
              </span>
              <CircleCheck v-if="store.tables[type.id] && !counts[type.id].error" class="size-5 shrink-0 text-emerald-600" aria-label="ผ่าน" />
              <CircleAlert v-else-if="counts[type.id].error" class="size-5 shrink-0 text-red-600" aria-label="มีข้อผิดพลาด" />
              <TriangleAlert v-else class="size-5 shrink-0 text-amber-600" aria-label="ยังไม่ครบ" />
            </span>
            <span class="mt-3 flex flex-wrap gap-1.5">
              <span v-if="counts[type.id].error" class="rounded-md bg-red-100 px-2 py-1 text-[11px] font-semibold text-red-800">{{ counts[type.id].error }} ข้อผิดพลาด</span>
              <span v-if="counts[type.id].warning" class="rounded-md bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-800">{{ counts[type.id].warning }} คำเตือน</span>
              <span v-if="!counts[type.id].error && !counts[type.id].warning && store.tables[type.id]" class="rounded-md bg-emerald-100 px-2 py-1 text-[11px] font-semibold text-emerald-800">ไม่พบปัญหา</span>
              <span v-if="!store.tables[type.id]" class="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-600">รอนำเข้า</span>
            </span>
          </button>
        </div>
      </section>

      <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="border-b border-slate-100 px-4 py-4 sm:px-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="text-xs font-bold uppercase tracking-wider text-primary-700">Data editor</p>
              <h2 class="mt-1 text-lg font-bold text-slate-900">{{ typeLabel(activeType) }}</h2>
              <p class="mt-1 truncate text-sm text-slate-500">{{ table?.sourceName || 'ยังไม่มีไฟล์ประเภทนี้' }}<span v-if="table?.sheet"> · ชีต {{ table.sheet }}</span></p>
            </div>
            <button type="button" class="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              :disabled="!store.history.length" @click="store.undo()">
              <Undo2 class="size-4" aria-hidden="true" /> ย้อนกลับการแก้ไข
            </button>
          </div>
        </div>

        <div v-if="!table" class="p-8 text-center">
          <p class="font-semibold text-slate-800">ยังไม่มีข้อมูลประเภท{{ typeLabel(activeType) }}</p>
          <p class="mt-1 text-sm text-slate-500">กลับไปเพิ่มไฟล์ประเภทนี้ที่หน้านำเข้าข้อมูล</p>
          <RouterLink to="/upload" class="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:underline">
            ไปหน้านำเข้าข้อมูล <ArrowRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </div>

        <template v-else>
          <div class="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:px-5">
            <label class="relative block min-w-0 flex-1 sm:max-w-md">
              <span class="sr-only">ค้นหาข้อมูลในตาราง</span>
              <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input v-model="search" type="search" placeholder="ค้นหาจากทุกคอลัมน์…"
                class="min-h-10 w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100" />
            </label>
            <label class="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input v-model="errorsOnly" type="checkbox" class="size-4 accent-primary-700" />
              แสดงเฉพาะแถวที่มีข้อผิดพลาด
            </label>
            <div class="flex items-center gap-3 text-xs text-slate-500 sm:ml-auto">
              <span class="inline-flex items-center gap-1.5"><i class="size-2.5 rounded-sm border border-red-300 bg-red-100"></i>ต้องแก้</span>
              <span class="inline-flex items-center gap-1.5"><i class="size-2.5 rounded-sm border border-amber-300 bg-amber-100"></i>ควรตรวจ</span>
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-slate-500 sm:px-5">
            <p>แสดง {{ pageStart.toLocaleString('th-TH') }}–{{ pageEnd.toLocaleString('th-TH') }} จาก {{ rowIndexes.length.toLocaleString('th-TH') }} แถว</p>
            <p>คลิกช่องข้อมูลเพื่อแก้ไข แล้วกด Tab เพื่อไปช่องถัดไป</p>
          </div>

          <div v-if="!rowIndexes.length" class="px-5 py-12 text-center">
            <p class="font-semibold text-slate-800">ไม่พบข้อมูลที่ตรงกับการค้นหา</p>
            <p class="mt-1 text-sm text-slate-500">ลองเปลี่ยนคำค้นหา หรือปิดตัวกรองแถวที่มีข้อผิดพลาด</p>
            <button type="button" class="mt-3 text-sm font-semibold text-primary-700 hover:underline"
              @click="search = ''; errorsOnly = false">
              ล้างตัวกรอง
            </button>
          </div>

          <div v-else class="max-h-[65vh] overflow-auto">
            <table class="w-full min-w-max border-collapse text-sm">
              <thead class="sticky top-0 z-10 bg-slate-100 shadow-sm">
                <tr>
                  <th class="sticky left-0 z-20 min-w-16 border-b border-r border-slate-200 bg-slate-100 px-3 py-3 text-left text-xs font-bold text-slate-500">แถว</th>
                  <th v-for="header in table.headers" :key="header" class="min-w-40 border-b border-slate-200 px-3 py-3 text-left text-xs font-bold text-slate-600">{{ header }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in pageRows" :key="row" class="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
                  <td class="sticky left-0 z-[1] border-r border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium tabular-nums text-slate-500">{{ row + 2 }}</td>
                  <td v-for="header in table.headers" :key="header" class="min-w-40 p-1.5">
                    <input :value="table.rows[row][header]" :data-cell="`${row}|${header}`"
                      :aria-label="`แถว ${row + 2}, ${header}`"
                      class="min-h-9 w-full rounded-md border px-2.5 py-1.5 text-sm outline-none transition"
                      :class="cellClass(row, header)" @change="onEdit(row, header, $event)" />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div v-if="pageCount > 1" class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:px-5">
            <p class="text-xs text-slate-500">หน้า {{ page + 1 }} จาก {{ pageCount }}</p>
            <div class="flex items-center gap-2">
              <button type="button" class="min-h-9 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="page === 0" @click="page--">ก่อนหน้า</button>
              <button type="button" class="min-h-9 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="page >= pageCount - 1" @click="page++">ถัดไป</button>
            </div>
          </div>
        </template>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-primary-700">Issue center</p>
            <h2 class="mt-1 text-lg font-bold text-slate-900">รายการที่ต้องตรวจสอบ</h2>
            <p class="mt-1 text-sm text-slate-500">กดรายการเพื่อเปิดไฟล์และเลื่อนไปยังช่องที่เกี่ยวข้องโดยตรง</p>
          </div>
          <span class="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">{{ filteredIssues.length }} รายการ</span>
        </div>

        <div class="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
          <div class="flex flex-wrap gap-2" role="group" aria-label="กรองระดับปัญหา">
            <button type="button" class="rounded-lg px-3 py-2 text-sm font-semibold"
              :class="issueFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'"
              @click="selectIssueFilter('all')">ทั้งหมด {{ issues.length }}</button>
            <button type="button" class="rounded-lg px-3 py-2 text-sm font-semibold"
              :class="issueFilter === 'error' ? 'bg-red-700 text-white' : 'bg-red-50 text-red-700 hover:bg-red-100'"
              @click="selectIssueFilter('error')">ข้อผิดพลาด {{ errorCount }}</button>
            <button type="button" class="rounded-lg px-3 py-2 text-sm font-semibold"
              :class="issueFilter === 'warning' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-800 hover:bg-amber-100'"
              @click="selectIssueFilter('warning')">คำเตือน {{ warningCount }}</button>
          </div>
          <label class="relative block min-w-0 flex-1 lg:max-w-sm lg:ml-auto">
            <span class="sr-only">ค้นหารายการปัญหา</span>
            <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input v-model="issueSearch" type="search" placeholder="ค้นหาปัญหา หรือชื่อคอลัมน์…"
              class="min-h-10 w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" />
          </label>
        </div>

        <div v-if="!filteredIssues.length" class="mt-4 rounded-xl bg-emerald-50 px-4 py-8 text-center">
          <CircleCheck class="mx-auto size-7 text-emerald-700" aria-hidden="true" />
          <p class="mt-2 font-semibold text-emerald-900">{{ issues.length ? 'ไม่พบรายการในตัวกรองนี้' : 'ไม่พบปัญหาในข้อมูลชุดนี้' }}</p>
          <p class="mt-1 text-sm text-emerald-800">{{ issues.length ? 'ลองเลือกตัวกรองประเภทอื่น' : 'ข้อมูลที่นำเข้าผ่านการตรวจสอบตามกฎที่ระบบกำหนดแล้ว' }}</p>
        </div>

        <ul v-else class="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
          <li v-for="item in shownIssues" :key="item.id">
            <button type="button" class="flex w-full items-start gap-3 p-3 text-left transition hover:bg-slate-50 sm:p-4"
              @click="goTo(item)">
              <span class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg"
                :class="item.severity === 'error' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'">
                <CircleAlert v-if="item.severity === 'error'" class="size-4" aria-hidden="true" />
                <TriangleAlert v-else class="size-4" aria-hidden="true" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex flex-wrap items-center gap-2">
                  <span class="font-semibold text-slate-900">{{ typeLabel(item.type) }}</span>
                  <span v-if="item.row >= 0" class="text-xs text-slate-500">แถว {{ item.row + 2 }} · {{ item.col }}</span>
                  <span class="rounded-md px-2 py-0.5 text-[11px] font-bold"
                    :class="item.severity === 'error' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'">
                    {{ item.severity === 'error' ? 'ต้องแก้ไข' : 'คำเตือน' }}
                  </span>
                </span>
                <span class="mt-1 block text-sm leading-6"
                  :class="item.severity === 'error' ? 'text-red-800' : 'text-amber-800'">{{ item.message }}</span>
              </span>
              <span class="hidden shrink-0 pt-1 text-xs font-semibold text-primary-700 sm:inline">ไปยังข้อมูล →</span>
            </button>
          </li>
        </ul>

        <button v-if="filteredIssues.length > 30" type="button"
          class="mt-3 text-sm font-semibold text-primary-700 hover:underline"
          @click="showAll = !showAll">
          {{ showAll ? 'แสดงเฉพาะ 30 รายการแรก' : `แสดงทั้งหมด ${filteredIssues.length} รายการ` }}
        </button>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-primary-700">Save & continue</p>
            <h2 class="mt-1 text-lg font-bold text-slate-900">บันทึกชุดข้อมูลและดำเนินการต่อ</h2>
            <p class="mt-1 text-sm text-slate-500">บันทึกชุดข้อมูลไว้ใช้ภายหลัง หรือไปยังขั้นตอนจัดตารางสอน</p>
          </div>
          <span class="rounded-full px-3 py-1.5 text-xs font-bold"
            :class="allReady ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'">
            {{ allReady ? 'พร้อมดำเนินการ' : 'ยังไม่พร้อม' }}
          </span>
        </div>

        <div v-if="!allReady" class="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          <p class="font-semibold text-slate-800">ยังไม่สามารถไปขั้นตอนจัดตารางสอนได้</p>
          <p class="mt-1">ต้องนำเข้าไฟล์ให้ครบและแก้ข้อผิดพลาดทั้งหมดก่อน คำเตือนสามารถตรวจสอบและพิจารณาได้</p>
        </div>

        <div v-else class="mt-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4">
          <p class="text-sm font-semibold text-emerald-900">ข้อมูลผ่านการตรวจสอบแล้ว</p>
          <p class="mt-1 text-sm text-emerald-800">คุณสามารถตั้งชื่อเพื่อบันทึกชุดข้อมูล หรือไปจัดตารางสอนได้ทันที</p>
          <div class="mt-4">
            <SaveName label="ชื่อชุดข้อมูล" :save="saveNamed" :current-id="store.datasetId" />
          </div>
          <button type="button" class="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            :disabled="store.saving" @click="proceed">
            {{ store.saving ? 'กำลังบันทึกข้อมูล…' : 'ยืนยันและไปจัดตารางสอน' }}
            <ArrowRight class="size-4" aria-hidden="true" />
          </button>
        </div>

        <div v-if="!isMock" class="mt-5 border-t border-slate-100 pt-5">
          <SavedList title="ชุดข้อมูลที่บันทึกไว้" :load="loadSaved" :open="openSaved"
            :remove="deleteDataset" :refresh-key="refreshKey" />
        </div>
      </section>
    </template>
  </main>
</template>
