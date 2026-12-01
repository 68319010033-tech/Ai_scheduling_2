<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { CircleAlert, CircleCheck, Download, FileSpreadsheet, Printer, TriangleAlert } from '@lucide/vue'
import { isMock } from '../lib/api'
import { useScheduleSource } from '../lib/exportSource'
import { OUTPUT_FILENAME, OUTPUT_HEADER, buildOutputCsv, checkOutput, downloadBlob } from '../lib/exportCsv'
import { downloadWorkbook } from '../lib/exportWorkbook'
import PrintModal from '../components/PrintModal.vue'

const { scheduleId, scheduleRows, tables, ensureLoaded } = useScheduleSource()

const csvText = ref('')
const source = ref('local')
const loading = ref(true)
const serverNote = ref('')
const printOpen = ref(false)
const xlsxBusy = ref(false)
const xlsxError = ref('')

async function loadCsv() {
  loading.value = true
  serverNote.value = ''
  await ensureLoaded()
  let text = ''
  if (scheduleId.value && !isMock) {
    try {
      const res = await fetch(`/api/schedules/${encodeURIComponent(scheduleId.value)}/export?format=csv`, {
        credentials: 'same-origin',
      })
      if (res.ok) {
        text = await res.text()
        source.value = 'server'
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
  loading.value = false
}
onMounted(loadCsv)

const report = computed(() => (csvText.value ? checkOutput(csvText.value, tables.value) : null))
const canDownload = computed(() => report.value?.headerOk && report.value.errorCount === 0)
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

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'
const primary =
  'inline-flex items-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40'
const secondary =
  'inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <div class="mx-auto max-w-5xl space-y-5 p-4 sm:p-6">
    <header>
      <h1 class="text-2xl font-bold text-emerald-900">ส่งออกผลลัพธ์</h1>
      <p class="mt-1 text-slate-600">ตรวจไฟล์ {{ OUTPUT_FILENAME }} ก่อนดาวน์โหลด แล้วเลือกรูปแบบไฟล์ที่ต้องการ</p>
    </header>

    <p v-if="loading" class="text-slate-500" aria-live="polite">กำลังเตรียมไฟล์…</p>

    <section v-else-if="!csvText" :class="card">
      <h2 class="text-lg font-semibold text-emerald-900">ยังไม่มีผลลัพธ์ให้ส่งออก</h2>
      <p class="mt-1 text-slate-600">สร้างตารางสอนก่อน แล้วกลับมาที่หน้านี้</p>
      <RouterLink to="/generate" :class="[primary, 'mt-4']">ไปหน้าจัดตารางสอน</RouterLink>
    </section>

    <template v-else>
      <section :class="card" aria-live="polite">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 class="text-lg font-semibold text-emerald-900">ผลการตรวจไฟล์</h2>
            <p class="mt-1 text-sm text-slate-600">
              {{ source === 'server' ? 'ไฟล์จากเซิร์ฟเวอร์' : 'สร้างจากผลลัพธ์ในเครื่อง' }} · อ่านกลับจากข้อความ CSV
              ที่จะดาวน์โหลดจริง แล้วเทียบกับข้อมูลนำเข้า
            </p>
          </div>
          <p
            v-if="report.headerOk && report.errorCount === 0"
            class="flex items-center gap-2 rounded-lg bg-green-50 px-3 py-1.5 font-semibold text-emerald-800"
          >
            <CircleCheck class="size-5" /> ผ่านการตรวจ
          </p>
          <p v-else class="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-1.5 font-semibold text-red-700">
            <CircleAlert class="size-5" /> พบข้อผิดพลาด {{ report.errorCount }} จุด
          </p>
        </div>

        <p v-if="serverNote" class="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">{{ serverNote }}</p>

        <dl class="mt-4 grid grid-cols-3 gap-3 text-center">
          <div class="rounded-lg bg-slate-50 p-3">
            <dt class="text-sm text-slate-600">แถว</dt>
            <dd class="text-xl font-bold text-emerald-900">{{ report.stats.rows }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-3">
            <dt class="text-sm text-slate-600">กลุ่ม</dt>
            <dd class="text-xl font-bold text-emerald-900">{{ report.stats.groups }}</dd>
          </div>
          <div class="rounded-lg bg-slate-50 p-3">
            <dt class="text-sm text-slate-600">คลาสเรียนร่วม</dt>
            <dd class="text-xl font-bold text-emerald-900">{{ report.stats.sharedEvents }}</dd>
          </div>
        </dl>

        <ul v-if="report.issues.length" class="mt-4 space-y-3">
          <li
            v-for="it in report.issues"
            :key="it.title"
            :role="it.level === 'error' ? 'alert' : undefined"
            :class="['rounded-lg p-3', it.level === 'error' ? 'bg-red-50' : 'bg-amber-50']"
          >
            <p :class="['flex items-center gap-2 font-semibold', it.level === 'error' ? 'text-red-700' : 'text-amber-700']">
              <CircleAlert v-if="it.level === 'error'" class="size-5 shrink-0" />
              <TriangleAlert v-else class="size-5 shrink-0" />
              <span>{{ it.title }} ({{ it.count }}) <span class="font-normal">· {{ it.rule }}</span></span>
            </p>
            <ul class="mt-1 list-inside list-disc text-sm text-slate-700">
              <li v-for="ex in it.examples" :key="ex">{{ ex }}</li>
              <li v-if="it.count > it.examples.length" class="list-none text-slate-500">
                และอีก {{ it.count - it.examples.length }} รายการ
              </li>
            </ul>
          </li>
        </ul>
        <p class="mt-3 text-xs text-slate-500">
          การตรวจนี้เป็นด่านสุดท้ายฝั่งหน้าเว็บ ไม่แทนที่ตัวตรวจของ backend (กฎอื่นเช่นประชุมหัวหน้า กิจกรรม โฮมรูม ตรวจที่ฝั่งเซิร์ฟเวอร์)
        </p>
      </section>

      <section :class="card">
        <h2 class="text-lg font-semibold text-emerald-900">ตัวอย่างไฟล์ {{ OUTPUT_FILENAME }}</h2>
        <div class="mt-3 overflow-x-auto">
          <table class="w-full min-w-[34rem] text-left text-sm">
            <thead>
              <tr class="border-b border-slate-200 text-slate-600">
                <th v-for="h in OUTPUT_HEADER" :key="h" class="px-2 py-1.5 font-mono font-semibold">{{ h }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(r, i) in report.rows.slice(0, 8)" :key="i" class="border-b border-slate-100">
                <td v-for="h in OUTPUT_HEADER" :key="h" class="px-2 py-1.5 font-mono">
                  {{ r[h] }}<span v-if="!r[h]" class="text-slate-400">(ว่าง)</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="mt-2 text-sm text-slate-500">แสดง 8 แถวแรกจากทั้งหมด {{ report.stats.rows }} แถว</p>
      </section>

      <section :class="card">
        <h2 class="text-lg font-semibold text-emerald-900">ดาวน์โหลด</h2>
        <div class="mt-3 flex flex-wrap gap-3">
          <button type="button" :class="primary" :disabled="!canDownload" @click="downloadCsv">
            <Download class="size-5" /> ดาวน์โหลด {{ OUTPUT_FILENAME }}
          </button>
          <button type="button" :class="secondary" :disabled="!canWorkbook || xlsxBusy" @click="downloadXlsx">
            <FileSpreadsheet class="size-5" /> {{ xlsxBusy ? 'กำลังสร้างไฟล์…' : 'ดาวน์โหลดตารางเรียน (Excel)' }}
          </button>
          <button type="button" :class="secondary" :disabled="!canWorkbook" @click="printOpen = true">
            <Printer class="size-5" /> พิมพ์ / บันทึกเป็น PDF
          </button>
          <button v-if="!canDownload" type="button" :class="secondary" @click="downloadCsv">
            ดาวน์โหลดทั้งที่มีข้อผิดพลาด
          </button>
        </div>
        <p v-if="!canDownload" class="mt-2 text-sm text-red-700">แก้ข้อผิดพลาดก่อน หรือดาวน์โหลดไปตรวจเองด้วยตัวเลือกด้านบน</p>
        <p v-if="!canWorkbook" class="mt-2 text-sm text-slate-500">ไฟล์ Excel ต้องมีตาราง timeslot ในข้อมูลที่นำเข้า</p>
        <p v-if="xlsxError" role="alert" class="mt-2 text-sm text-red-700">{{ xlsxError }}</p>
      </section>
    </template>

    <PrintModal v-model="printOpen" />
  </div>
</template>