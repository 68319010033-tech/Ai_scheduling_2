<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { TriangleAlert, CircleAlert, CircleCheck, Undo2, Search } from '@lucide/vue'
import { FILE_TYPES } from '../lib/fileTypes'
import { validateTables } from '../lib/validate'
import { useDatasetStore } from '../stores/dataset'
import SaveName from '../components/SaveName.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import SavedList from '../components/SavedList.vue'
import { deleteDataset, isMock, listDatasets, saveDataset } from '../lib/api'

const PAGE_SIZE = 100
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
const pendingSuggestions = computed(() => store.datasetId ? store.suggestions.filter((item) => item.status === 'pending') : [])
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
}
const activeType = ref(FILE_TYPES[0].id)
const search = ref('')
const errorsOnly = ref(false)
const page = ref(0)
const showAll = ref(false)

const issues = computed(() => validateTables(store.tables))
const errorCount = computed(() => issues.value.filter((i) => i.severity === 'error').length)
const warningCount = computed(() => issues.value.length - errorCount.value)

const counts = computed(() => {
    const m = Object.fromEntries(FILE_TYPES.map((t) => [t.id, { error: 0, warning: 0 }]))
    for (const i of issues.value) m[i.type][i.severity]++
    return m
})
const readyFiles = computed(() => FILE_TYPES.filter((t) => store.tables[t.id] && counts.value[t.id].error === 0).length)
const registrations = computed(() => store.tables.register?.rows.length ?? 0)

const sortedIssues = computed(() =>
    [...issues.value].sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1)),
)
const shownIssues = computed(() => (showAll.value ? sortedIssues.value : sortedIssues.value.slice(0, 30)))
const typeLabel = (id) => FILE_TYPES.find((t) => t.id === id)?.label ?? id

const table = computed(() => store.tables[activeType.value])
const cellInfo = computed(() => {
    const cells = new Map()
    const errorRows = new Set()
    for (const i of issues.value) {
        if (i.type !== activeType.value || i.row < 0) continue
        const k = `${i.row}|${i.col}`
        if (cells.get(k) !== 'error') cells.set(k, i.severity)
        if (i.severity === 'error') errorRows.add(i.row)
    }
    return { cells, errorRows }
})
const rowIndexes = computed(() => {
    const tb = table.value
    if (!tb) return []
    const q = search.value.trim().toLowerCase()
    const out = []
    tb.rows.forEach((r, i) => {
        if (errorsOnly.value && !cellInfo.value.errorRows.has(i)) return
        if (q && !tb.headers.some((h) => String(r[h] ?? '').toLowerCase().includes(q))) return
        out.push(i)
    })
    return out
})
const pageCount = computed(() => Math.max(1, Math.ceil(rowIndexes.value.length / PAGE_SIZE)))
const pageRows = computed(() => rowIndexes.value.slice(page.value * PAGE_SIZE, (page.value + 1) * PAGE_SIZE))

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
    const el = document.querySelector(`[data-cell="${issue.row}|${issue.col}"]`)
    el?.scrollIntoView({ block: 'center' })
    el?.focus()
}
function onEdit(i, col, e) {
    store.editCell(activeType.value, i, col, e.target.value.trim())
}
const cellClass = (i, h) => {
    const s = cellInfo.value.cells.get(`${i}|${h}`)
    return s === 'error'
        ? 'border-red-400 bg-red-50'
        : s === 'warning'
            ? 'border-amber-400 bg-amber-50'
            : 'border-transparent hover:border-slate-300'
}
</script>

<template>
    <div class="workflow-page">
        <ConfirmDialog ref="confirmation" />
        <header class="workflow-heading">
            <h1>ตรวจสอบข้อมูล</h1>
            <p>ตรวจข้อผิดพลาดและยืนยันข้อมูลก่อนจัดตารางสอน</p>
        </header>
        <section v-if="pendingSuggestions.length" class="workflow-panel">
            <h2 class="font-semibold">รายการแนะนำให้แก้ไข ({{ pendingSuggestions.length }})</h2>
            <ul class="mt-2 max-h-72 space-y-2 overflow-auto">
                <li v-for="item in pendingSuggestions" :key="item.id">
                    <label class="flex gap-2 text-sm">
                        <input v-model="selectedSuggestions" type="checkbox" :value="item.id" :disabled="store.saving" />
                        <span>{{ item.sourceName }} แถว {{ item.row }} · {{ item.column }} · {{ item.reason }}
                            <span v-if="item.column !== '*'" class="block whitespace-pre-wrap">{{ JSON.stringify(item.originalValue) }} → {{ JSON.stringify(item.proposedValue) }}</span>
                        </span>
                    </label>
                </li>
            </ul>
            <button class="mt-3 rounded-lg bg-primary-700 px-4 py-2 text-white disabled:opacity-40"
                :disabled="store.saving || !selectedSuggestions.length" @click="applySelected">ยืนยันรายการที่เลือก</button>
        </section>
        <p v-if="store.saveError" role="alert" class="text-red-700">{{ store.saveError }}</p>
        <section v-if="!store.entries.length" class="workflow-panel">
            <p class="mt-2 text-slate-600">ยังไม่มีข้อมูล กรุณานำเข้าไฟล์ก่อน</p>
            <RouterLink to="/upload"
                class="mt-4 inline-block rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600">
                ไปหน้านำเข้าข้อมูล
            </RouterLink>
            <SavedList v-if="!isMock" class="mt-4" title="ชุดข้อมูลที่บันทึกไว้" :load="loadSaved" :open="openSaved"
                :remove="deleteDataset" />
        </section>

        <template v-else>
            <section class="workflow-panel">
                <div class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-live="polite">
                    <div class="rounded-xl bg-primary-50 p-3">
                        <p class="text-sm text-slate-600">ไฟล์ที่พร้อม</p>
                        <p class="text-2xl font-bold text-primary-900">{{ readyFiles }}/7</p>
                    </div>
                    <div class="rounded-xl bg-slate-50 p-3">
                        <p class="text-sm text-slate-600">รายการลงทะเบียน</p>
                        <p class="text-2xl font-bold">{{ registrations }}</p>
                    </div>
                    <div class="rounded-xl bg-red-50 p-3">
                        <p class="text-sm text-slate-600">ข้อผิดพลาด</p>
                        <p class="text-2xl font-bold text-red-700">{{ errorCount }}</p>
                    </div>
                    <div class="rounded-xl bg-amber-50 p-3">
                        <p class="text-sm text-slate-600">คำเตือน</p>
                        <p class="text-2xl font-bold text-amber-700">{{ warningCount }}</p>
                    </div>
                </div>
                <button v-if="store.ready && errorCount && !store.datasetId && !isMock"
                    class="mt-4 rounded-lg border px-4 py-2" :disabled="store.saving" @click="store.saveToServer()">
                    ตรวจคำแนะนำการแก้ไขจากเซิร์ฟเวอร์
                </button>
                <div v-if="errorCount === 0 && readyFiles === 7"
                    class="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-green-50 p-3 text-primary-900">
                    <CircleCheck class="size-5" />
                    <span>ข้อมูลพร้อมแล้ว{{ warningCount ? ` (มีคำเตือน ${warningCount} รายการ ควรตรวจสอบ)` : ''
                        }}</span>
                    <button class="ml-auto rounded-lg bg-primary-700 px-4 py-2 font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40" :disabled="store.saving" @click="proceed">
                         {{ store.saving ? 'กำลังส่งข้อมูล…' : 'ยืนยันและไปจัดตารางสอน' }}
                    </button>
                    <SaveName label="ชื่อชุดข้อมูล" :save="saveNamed" :current-id="store.datasetId" />
                    <SavedList v-if="!isMock" title="ชุดข้อมูลที่บันทึกไว้" :load="loadSaved" :open="openSaved"
                        :remove="deleteDataset" :refresh-key="refreshKey" />
                </div>
            </section>

            <section class="workflow-panel">
                <h2 class="text-lg font-bold">รายการปัญหา</h2>
                <p v-if="!issues.length" class="mt-2 text-primary-700">ไม่พบปัญหา</p>
                <ul v-else class="mt-3 divide-y divide-slate-100">
                    <li v-for="i in shownIssues" :key="i.id">
                        <button class="flex w-full items-start gap-3 py-2 text-left hover:bg-slate-50" @click="goTo(i)">
                            <CircleAlert v-if="i.severity === 'error'" class="mt-0.5 size-5 shrink-0 text-red-700" />
                            <TriangleAlert v-else class="mt-0.5 size-5 shrink-0 text-amber-700" />
                            <span class="min-w-0">
                                <span class="font-semibold">{{ typeLabel(i.type) }}</span>
                                <span v-if="i.row >= 0" class="text-slate-500"> · แถว {{ i.row + 2 }} · {{ i.col
                                    }}</span>
                                <span class="block text-sm"
                                    :class="i.severity === 'error' ? 'text-red-700' : 'text-amber-700'">{{ i.message
                                    }}</span>
                            </span>
                        </button>
                    </li>
                </ul>
                <button v-if="sortedIssues.length > 30" class="mt-2 text-sm font-semibold text-primary-700 underline"
                    @click="showAll = !showAll">
                    {{ showAll ? 'แสดงน้อยลง' : `แสดงทั้งหมด ${sortedIssues.length} รายการ` }}
                </button>
            </section>

            <section class="workflow-panel">
                <div class="flex flex-wrap gap-2" role="tablist">
                    <button v-for="t in FILE_TYPES" :key="t.id" role="tab" :aria-selected="activeType === t.id"
                        class="rounded-lg px-3 py-1.5 text-sm font-semibold"
                        :class="activeType === t.id ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-primary-50'"
                        @click="selectTab(t.id)">
                        {{ t.label }}
                        <span v-if="counts[t.id].error" class="ml-1 rounded bg-red-600 px-1.5 text-xs text-white">{{
                            counts[t.id].error }}</span>
                    </button>
                </div>

                <p v-if="!table" class="mt-4 text-slate-600">ยังไม่มีไฟล์ประเภทนี้ กรุณากลับไปนำเข้าที่หน้านำเข้าข้อมูล
                </p>
                <template v-else>
                    <div class="mt-4 flex flex-wrap items-center gap-3">
                        <label class="relative">
                            <Search class="absolute left-2.5 top-2.5 size-4 text-slate-400" />
                            <input v-model="search" type="search" placeholder="ค้นหาในตาราง"
                                class="rounded-lg border border-slate-300 py-2 pl-8 pr-3" @input="page = 0" />
                        </label>
                        <label class="flex items-center gap-2 text-sm">
                            <input v-model="errorsOnly" type="checkbox" @change="page = 0" />
                            แสดงเฉพาะแถวที่มีข้อผิดพลาด
                        </label>
                        <button
                            class="ml-auto flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                            :disabled="!store.history.length" @click="store.undo()">
                            <Undo2 class="size-4" /> ย้อนกลับ
                        </button>
                    </div>
                    <p class="mt-2 text-sm text-slate-500">{{ table.sourceName }} · {{ rowIndexes.length }} แถว</p>

                    <div class="mt-3 overflow-x-auto rounded-lg border border-slate-200">
                        <table class="w-full border-collapse text-sm">
                            <thead class="bg-slate-50">
                                <tr>
                                    <th class="px-2 py-2 text-left font-semibold text-slate-500">แถว</th>
                                    <th v-for="h in table.headers" :key="h" class="px-2 py-2 text-left font-semibold">{{
                                        h }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="i in pageRows" :key="i" class="border-t border-slate-100">
                                    <td class="px-2 py-1 text-slate-500">{{ i + 2 }}</td>
                                    <td v-for="h in table.headers" :key="h" class="p-1">
                                        <input :value="table.rows[i][h]" :data-cell="`${i}|${h}`"
                                            class="w-full min-w-28 rounded border px-2 py-1" :class="cellClass(i, h)"
                                            @change="onEdit(i, h, $event)" />
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <div v-if="pageCount > 1" class="mt-3 flex items-center justify-center gap-3 text-sm">
                        <button class="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40"
                            :disabled="page === 0" @click="page--">ก่อนหน้า</button>
                        <span>หน้า {{ page + 1 }} / {{ pageCount }}</span>
                        <button class="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-40"
                            :disabled="page >= pageCount - 1" @click="page++">ถัดไป</button>
                    </div>
                </template>
            </section>
        </template>
    </div>
</template>