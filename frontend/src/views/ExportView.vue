<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  RefreshCw,
  Share2,
  TriangleAlert,
} from '@lucide/vue'
import { isMock } from '../lib/api'
import { useScheduleSource } from '../lib/exportSource'
import { OUTPUT_FILENAME, OUTPUT_HEADER, buildOutputCsv, checkOutput, downloadBlob } from '../lib/exportCsv'
import { downloadWorkbook } from '../lib/exportWorkbook'
import PrintModal from '../components/PrintModal.vue'

const { scheduleId, scheduleRows, tables, ensureLoaded } = useScheduleSource()

const PREVIEW_PAGE_SIZE = 8
const csvText = ref('')
const previewPage = ref(0)
const source = ref('local')
const loading = ref(true)
const loadError = ref('')
const serverNote = ref('')
const printOpen = ref(false)
const xlsxBusy = ref(false)
const xlsxError = ref('')

async function loadCsv() {
  previewPage.value = 0
  loading.value = true
  loadError.value = ''
  serverNote.value = ''
  source.value = 'local'

  try {
    await ensureLoaded()
    let text = ''

    if (scheduleId.value && !isMock) {
      try {
        const res = await fetch(`/api/schedules/${encodeURIComponent(scheduleId.value)}/export?format=csv`, {
          credentials: 'include',
        })
        if (res.ok) {
          text = await res.text()
          if (text) source.value = 'server'
        } else {
          serverNote.value = `ดึงไฟล์จากเซิร์ฟเวอร์ไม่สำเร็จ (HTTP ${res.status}) จึงสร้างจากผลลัพธ์ในเครื่องแทน`
        }
      } catch {
        serverNote.value = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ จึงสร้างจากผลลัพธ์ในเครื่องแทน'
      }
    }

    if (!text && scheduleRows.value.length) {
      text = buildOutputCsv(scheduleRows.value)
      source.value = 'local'
    }

    csvText.value = text
  } catch (e) {
    csvText.value = ''
    loadError.value = e?.message || 'โหลดข้อมูลสำหรับส่งออกไม่สำเร็จ'
  } finally {
    loading.value = false
  }
}
onMounted(loadCsv)

const report = computed(() => (csvText.value ? checkOutput(csvText.value, tables.value, scheduleRows.value) : null))
const previewTotal = computed(() => report.value?.rows.length ?? 0)
const previewStart = computed(() => previewPage.value * PREVIEW_PAGE_SIZE)
const previewEnd = computed(() => Math.min(previewStart.value + PREVIEW_PAGE_SIZE, previewTotal.value))
const previewRows = computed(() => report.value?.rows.slice(previewStart.value, previewEnd.value) ?? [])

const canDownload = computed(() => !!report.value?.headerOk && report.value.errorCount === 0)
const canWorkbook = computed(() => scheduleRows.value.length > 0 && (tables.value.timeslot?.length ?? 0) > 0)

function downloadCsv() {
  downloadBlob(OUTPUT_FILENAME, new Blob([csvText.value], { type: 'text/csv;charset=utf-8' }))
}

async function downloadXlsx() {
  xlsxBusy.value = true
  xlsxError.value = ''
  try {
    await downloadWorkbook(scheduleRows.value, tables.value)
  } catch (e) {
    xlsxError.value = e?.message || 'สร้างไฟล์ Excel ไม่สำเร็จ'
  } finally {
    xlsxBusy.value = false
  }
}

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 font-semibold text-white shadow-sm transition hover:bg-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700 disabled:cursor-not-allowed disabled:opacity-40'
const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 transition hover:border-primary-300 hover:bg-primary-50 hover:text-primary-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700 disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <main class="workflow-page workflow-page-wide space-y-5 sm:space-y-6">
    <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div class="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary-700">
          <FileText class="size-4" aria-hidden="true" />
          Export center
        </div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">ส่งออกผลลัพธ์</h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
          ตรวจสอบความถูกต้องของตารางก่อนดาวน์โหลด เลือกรูปแบบไฟล์ที่เหมาะกับการใช้งานได้จากหน้านี้
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span v-if="scheduleId" class="inline-flex min-h-9 items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
          <span class="size-2 rounded-full bg-emerald-500"></span>
          มีชุดตารางพร้อมส่งออก
        </span>
        <button type="button" :class="secondary" :disabled="loading" @click="loadCsv">
          <RefreshCw class="size-4" :class="{ 'animate-spin': loading }" aria-hidden="true" />
          {{ loading ? 'กำลังโหลด…' : 'โหลดข้อมูลใหม่' }}
        </button>
      </div>
    </header>

    <section v-if="isMock" class="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
      <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div>
        <p class="font-semibold">โหมดจำลอง</p>
        <p class="mt-1 text-amber-800">ไฟล์ที่สร้างในโหมดนี้เป็นข้อมูลตัวอย่าง ไม่ใช่ผลจากตัวแก้ปัญหาจริง</p>
      </div>
    </section>

    <section v-if="loading" :class="card" class="space-y-4" aria-live="polite">
      <div class="flex items-center gap-3">
        <span class="grid size-11 place-items-center rounded-xl bg-primary-50 text-primary-700">
          <RefreshCw class="size-5 animate-spin" aria-hidden="true" />
        </span>
        <div>
          <h2 class="font-bold text-slate-900">กำลังเตรียมไฟล์สำหรับส่งออก</h2>
          <p class="mt-1 text-sm text-slate-500">กำลังโหลดตารางและตรวจสอบข้อมูลเบื้องต้น</p>
        </div>
      </div>
      <div class="h-2 overflow-hidden rounded-full bg-slate-100">
        <div class="h-full w-1/3 animate-pulse rounded-full bg-primary-600"></div>
      </div>
    </section>

    <section v-else-if="loadError" :class="card" class="border-red-200" role="alert">
      <div class="flex items-start gap-3">
        <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-red-50 text-red-700">
          <CircleAlert class="size-5" aria-hidden="true" />
        </span>
        <div class="min-w-0">
          <h2 class="font-bold text-red-800">โหลดข้อมูลไม่สำเร็จ</h2>
          <p class="mt-1 text-sm text-red-700">{{ loadError }}</p>
          <button type="button" :class="secondary" class="mt-4" @click="loadCsv">
            <RefreshCw class="size-4" aria-hidden="true" /> ลองอีกครั้ง
          </button>
        </div>
      </div>
    </section>

    <section v-else-if="!csvText" :class="card" class="overflow-hidden">
      <div class="mx-auto max-w-xl py-8 text-center sm:py-12">
        <span class="mx-auto grid size-16 place-items-center rounded-2xl bg-primary-50 text-primary-700">
          <FileSpreadsheet class="size-8" aria-hidden="true" />
        </span>
        <h2 class="mt-5 text-xl font-bold text-slate-900">ยังไม่มีผลลัพธ์ให้ส่งออก</h2>
        <p class="mt-2 text-sm leading-6 text-slate-500">
          ต้องสร้างตารางสอนให้สำเร็จก่อน จึงจะสามารถตรวจสอบและดาวน์โหลดไฟล์ได้
        </p>
        <RouterLink to="/generate" :class="primary" class="mt-5">
          ไปหน้าจัดตารางสอน <ArrowRight class="size-4" aria-hidden="true" />
        </RouterLink>
      </div>
    </section>

    <template v-else>
      <section :class="card" aria-live="polite">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl"
              :class="canDownload ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'">
              <CircleCheck v-if="canDownload" class="size-6" aria-hidden="true" />
              <CircleAlert v-else class="size-6" aria-hidden="true" />
            </span>
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-slate-400">Validation result</p>
              <h2 class="mt-1 text-lg font-bold text-slate-900">
                {{ canDownload ? 'ไฟล์พร้อมดาวน์โหลด' : 'ต้องตรวจสอบไฟล์ก่อนดาวน์โหลด' }}
              </h2>
              <p class="mt-1 text-sm leading-6 text-slate-500">
                {{ source === 'server' ? 'ข้อมูลต้นทาง: เซิร์ฟเวอร์' : 'ข้อมูลต้นทาง: สร้างจากผลลัพธ์ในเครื่อง' }}
                · ตรวจจาก CSV ที่จะส่งออกจริง
              </p>
            </div>
          </div>
          <span class="inline-flex w-fit items-center gap-2 rounded-full px-3 py-1.5 text-sm font-semibold"
            :class="canDownload ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'">
            <span class="size-2 rounded-full" :class="canDownload ? 'bg-emerald-500' : 'bg-red-500'"></span>
            {{ canDownload ? 'ผ่านการตรวจ' : `พบข้อผิดพลาด ${report.errorCount} จุด` }}
          </span>
        </div>

        <p v-if="serverNote" class="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {{ serverNote }}
        </p>

        <div class="mt-5 grid gap-3 sm:grid-cols-3">
          <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div class="flex items-center gap-2 text-sm font-medium text-slate-500">
              <Database class="size-4" aria-hidden="true" /> จำนวนแถว
            </div>
            <p class="mt-2 text-2xl font-bold tabular-nums text-slate-900">{{ report.stats.rows }}</p>
            <p class="mt-1 text-xs text-slate-400">รายการเรียนในไฟล์</p>
          </div>
          <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div class="flex items-center gap-2 text-sm font-medium text-slate-500">
              <Users class="size-4" aria-hidden="true" /> กลุ่มเรียน
            </div>
            <p class="mt-2 text-2xl font-bold tabular-nums text-slate-900">{{ report.stats.groups }}</p>
            <p class="mt-1 text-xs text-slate-400">กลุ่มที่มีตารางเรียน</p>
          </div>
          <div class="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div class="flex items-center gap-2 text-sm font-medium text-slate-500">
              <Share2 class="size-4" aria-hidden="true" /> คลาสเรียนร่วม
            </div>
            <p class="mt-2 text-2xl font-bold tabular-nums text-slate-900">{{ report.stats.sharedEvents }}</p>
            <p class="mt-1 text-xs text-slate-400">รายการที่เรียนร่วมกัน</p>
          </div>
        </div>

        <div v-if="report.issues.length" class="mt-5 space-y-3">
          <div class="flex items-center justify-between gap-3">
            <h3 class="font-bold text-slate-900">รายการที่ควรตรวจสอบ</h3>
            <span class="text-xs text-slate-500">{{ report.issues.length }} ประเภทปัญหา</span>
          </div>
          <ul class="space-y-3">
            <li v-for="it in report.issues" :key="it.title"
              :role="it.level === 'error' ? 'alert' : 'status'"
              :class="['rounded-xl border p-4', it.level === 'error' ? 'border-red-200 bg-red-50/80' : 'border-amber-200 bg-amber-50/80']">
              <div class="flex items-start gap-3">
                <CircleAlert v-if="it.level === 'error'" class="mt-0.5 size-5 shrink-0 text-red-700" aria-hidden="true" />
                <TriangleAlert v-else class="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div class="min-w-0 flex-1">
                  <p :class="['font-semibold', it.level === 'error' ? 'text-red-800' : 'text-amber-800']">
                    {{ it.title }} <span class="font-bold">({{ it.count }})</span>
                  </p>
                  <p class="mt-0.5 text-sm text-slate-600">{{ it.rule }}</p>
                  <ul class="mt-2 list-inside list-disc space-y-1 text-sm text-slate-700">
                    <li v-for="ex in it.examples" :key="ex">{{ ex }}</li>
                    <li v-if="it.count > it.examples.length" class="list-none text-slate-500">
                      และอีก {{ it.count - it.examples.length }} รายการ
                    </li>
                  </ul>
                </div>
              </div>
            </li>
          </ul>
        </div>
        <div v-else class="mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <CircleCheck class="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <div>
            <p class="font-semibold text-emerald-900">ไม่พบปัญหาจากการตรวจไฟล์ CSV</p>
            <p class="mt-1 text-sm text-emerald-800">รูปแบบหัวคอลัมน์และข้อมูลที่ตรวจสอบผ่านเกณฑ์ของหน้าเว็บแล้ว</p>
          </div>
        </div>

        <p class="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">
          หมายเหตุ: การตรวจนี้เป็นด่านสุดท้ายฝั่งหน้าเว็บ ไม่แทนที่การตรวจของ backend
          (เช่น กฎประชุมหัวหน้า กิจกรรม และโฮมรูม ซึ่งตรวจที่ฝั่งเซิร์ฟเวอร์)
        </p>
      </section>

      <section :class="card">
        <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-primary-700">File preview</p>
            <h2 class="mt-1 text-lg font-bold text-slate-900">ตัวอย่างข้อมูลก่อนส่งออก</h2>
            <p class="mt-1 text-sm text-slate-500">ตรวจดูข้อมูลจริงในไฟล์ {{ OUTPUT_FILENAME }} ก่อนดาวน์โหลด</p>
          </div>
          <span class="w-fit rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {{ previewTotal }} แถว
          </span>
        </div>

        <div class="mt-4 overflow-hidden rounded-xl border border-slate-200">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[42rem] border-collapse text-left text-sm">
              <thead class="bg-slate-50">
                <tr>
                  <th class="w-12 px-3 py-3 text-center text-xs font-semibold text-slate-400">#</th>
                  <th v-for="h in OUTPUT_HEADER" :key="h" class="whitespace-nowrap border-b border-slate-200 px-3 py-3 font-mono text-xs font-bold text-slate-600">
                    {{ h }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(r, i) in previewRows" :key="previewStart + i" class="border-b border-slate-100 last:border-0 hover:bg-primary-50/40">
                  <td class="px-3 py-3 text-center text-xs tabular-nums text-slate-400">{{ previewStart + i + 1 }}</td>
                  <td v-for="h in OUTPUT_HEADER" :key="h" class="max-w-64 px-3 py-3 font-mono text-xs text-slate-700">
                    <span v-if="r[h]">{{ r[h] }}</span>
                    <span v-else class="italic text-slate-400">(ว่าง)</span>
                  </td>
                </tr>
                <tr v-if="!report.rows.length">
                  <td :colspan="OUTPUT_HEADER.length + 1" class="px-4 py-8 text-center text-sm text-slate-500">ไม่มีแถวข้อมูลสำหรับแสดงตัวอย่าง</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div v-if="previewTotal" class="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p role="status" aria-atomic="true" class="text-sm tabular-nums text-slate-600">
            {{ previewStart + 1 }}–{{ previewEnd }} / {{ previewTotal }} แถว
          </p>
          <div v-if="previewTotal > PREVIEW_PAGE_SIZE" class="flex flex-wrap items-center gap-2">
            <button type="button" :class="secondary" :disabled="previewPage === 0" @click="previewPage--">
              <ArrowLeft class="size-4" aria-hidden="true" />
              <span>ก่อนหน้า</span>
            </button>
            <button type="button" :class="secondary" :disabled="previewEnd >= previewTotal" @click="previewPage++">
              <span>ถัดไป</span>
              <ArrowRight class="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      <section :class="card" class="overflow-hidden">
        <div class="flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p class="text-xs font-bold uppercase tracking-wider text-primary-700">Download options</p>
            <h2 class="mt-1 text-lg font-bold text-slate-900">เลือกรูปแบบไฟล์ที่ต้องการ</h2>
            <p class="mt-1 text-sm text-slate-500">เลือกดาวน์โหลดหรือพิมพ์ตามรูปแบบการใช้งาน</p>
          </div>
          <span class="w-fit rounded-full px-3 py-1 text-xs font-semibold"
            :class="canDownload ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'">
            {{ canDownload ? 'พร้อมส่งออก' : 'มีข้อควรตรวจสอบ' }}
          </span>
        </div>

        <div class="mt-5 grid gap-3 lg:grid-cols-3">
          <article class="flex flex-col rounded-xl border border-primary-200 bg-primary-50/50 p-4">
            <span class="grid size-10 place-items-center rounded-xl bg-primary-100 text-primary-800">
              <FileText class="size-5" aria-hidden="true" />
            </span>
            <h3 class="mt-3 font-bold text-slate-900">ไฟล์ CSV</h3>
            <p class="mt-1 flex-1 text-sm leading-6 text-slate-500">เหมาะสำหรับนำข้อมูลไปเปิดใน Excel หรือระบบอื่น</p>
            <button type="button" :class="primary" class="mt-4 w-full" :disabled="!canDownload" @click="downloadCsv">
              <Download class="size-4" aria-hidden="true" /> ดาวน์โหลด CSV
            </button>
            <p v-if="!canDownload" class="mt-2 text-xs text-red-700">ปิดใช้งานจนกว่าจะแก้ข้อผิดพลาด</p>
          </article>

          <article class="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
            <span class="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <FileSpreadsheet class="size-5" aria-hidden="true" />
            </span>
            <h3 class="mt-3 font-bold text-slate-900">ไฟล์ Excel</h3>
            <p class="mt-1 flex-1 text-sm leading-6 text-slate-500">ดาวน์โหลดตารางเรียนในรูปแบบสมุดงาน Excel</p>
            <button type="button" :class="secondary" class="mt-4 w-full" :disabled="!canWorkbook || xlsxBusy" @click="downloadXlsx">
              <RefreshCw v-if="xlsxBusy" class="size-4 animate-spin" aria-hidden="true" />
              <Download v-else class="size-4" aria-hidden="true" />
              {{ xlsxBusy ? 'กำลังสร้างไฟล์…' : 'ดาวน์โหลด Excel' }}
            </button>
            <p v-if="!canWorkbook" class="mt-2 text-xs text-slate-500">ต้องมีข้อมูล timeslot ในชุดข้อมูล</p>
          </article>

          <article class="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
            <span class="grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-700">
              <Printer class="size-5" aria-hidden="true" />
            </span>
            <h3 class="mt-3 font-bold text-slate-900">พิมพ์ / PDF</h3>
            <p class="mt-1 flex-1 text-sm leading-6 text-slate-500">เลือกกลุ่ม ครู หรือห้อง แล้วพิมพ์หรือบันทึกเป็น PDF</p>
            <button type="button" :class="secondary" class="mt-4 w-full" :disabled="!canWorkbook" @click="printOpen = true">
              <Printer class="size-4" aria-hidden="true" /> พิมพ์ / บันทึก PDF
            </button>
            <p v-if="!canWorkbook" class="mt-2 text-xs text-slate-500">ต้องมีข้อมูล timeslot ในชุดข้อมูล</p>
          </article>
        </div>

        <div v-if="!canDownload" class="mt-5 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-start gap-2 text-sm text-amber-900">
            <TriangleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p>หากจำเป็นต้องตรวจไฟล์ด้วยตนเอง สามารถดาวน์โหลด CSV ที่มีข้อผิดพลาดได้ แต่ไม่แนะนำให้นำไปใช้งานจริง</p>
          </div>
          <button type="button" :class="secondary" class="shrink-0 border-amber-300 text-amber-900 hover:bg-amber-100" @click="downloadCsv">
            <Download class="size-4" aria-hidden="true" /> ดาวน์โหลดเพื่อตรวจเอง
          </button>
        </div>

        <p v-if="xlsxError" role="alert" class="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {{ xlsxError }}
        </p>
      </section>
    </template>

    <PrintModal v-model="printOpen" />
  </main>
</template>