<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, CalendarDays, Check, Circle, RefreshCw } from '@lucide/vue'
import { FILE_TYPES } from '../lib/fileTypes'
import { useDatasetStore } from '../stores/dataset'
import { useJobStore } from '../stores/job'

const dataset = useDatasetStore()
const job = useJobStore()

const total = FILE_TYPES.length
const readyCount = computed(() => total - dataset.missing.length)
const saved = computed(() => Boolean(dataset.datasetId))
// ตารางที่สร้างจากข้อมูลชุดปัจจุบัน (ถ้าแก้ข้อมูล datasetId จะถูกล้าง)
const hasSchedule = computed(() => saved.value && Boolean(job.scheduleId))
const solving = computed(() => ['submitting', 'queued', 'running'].includes(job.status))

const next = computed(() => {
  if (solving.value) return { to: '/generate', label: 'ดูสถานะ', text: 'ระบบกำลังจัดตารางสอน' }
  if (hasSchedule.value) return { to: '/timetable', label: 'เปิดตารางสอน', text: 'ตารางสอนสร้างเสร็จแล้ว' }
  if (saved.value) return { to: '/generate', label: 'จัดตารางสอน', text: 'ส่งข้อมูลขึ้นระบบแล้ว พร้อมจัดตาราง' }
  if (dataset.ready) return { to: '/validate', label: 'ตรวจสอบข้อมูล', text: 'อัปโหลดครบแล้ว ตรวจสอบและยืนยันข้อมูล' }
  return { to: '/upload', label: 'นำเข้าข้อมูล', text: `เลือกไฟล์ข้อมูลให้ครบ ${total} ประเภท` }
})

const steps = computed(() => [
  { to: '/upload', label: 'เตรียมข้อมูล', done: dataset.ready, open: true, hint: '' },
  { to: '/validate', label: 'ตรวจสอบข้อมูล', done: saved.value, open: dataset.ready, hint: 'อัปโหลดไฟล์ให้ครบก่อน' },
  { to: '/generate', label: 'จัดตารางสอน', done: hasSchedule.value, open: saved.value, hint: 'ตรวจสอบและยืนยันข้อมูลก่อน' },
  { to: '/export', label: 'ส่งออกผลลัพธ์', done: false, open: hasSchedule.value, hint: 'จัดตารางสอนให้สำเร็จก่อน' },
])

const HEALTH = {
  checking: { text: 'กำลังตรวจสอบ', class: 'bg-slate-100 text-slate-700' },
  ready: { text: 'พร้อมใช้งาน', class: 'bg-green-50 text-[#064e3b]' },
  attention: { text: 'ต้องตรวจสอบ', class: 'bg-amber-50 text-[#b45309]' },
  down: { text: 'ใช้งานไม่ได้', class: 'bg-red-50 text-[#b91c1c]' },
}
const health = ref('checking')

async function checkHealth() {
  health.value = 'checking'
  try {
    const res = await fetch('/api/health', { credentials: 'include', signal: AbortSignal.timeout(5000) })
    if (res.status >= 500) {
      health.value = 'down'
      return
    }
    const body = await res.json().catch(() => null)
    health.value = res.ok && body?.ok === true ? 'ready' : 'attention'
  } catch {
    health.value = 'down'
  }
}
onMounted(checkHealth)
</script>

<template>
  <div class="mx-auto max-w-7xl space-y-5 sm:space-y-6">
    <header>
      <h1 class="text-2xl font-bold tracking-tight sm:text-3xl text-[#064e3b]">ระบบจัดตารางสอนอัตโนมัติ</h1>
      <p class="mt-2 text-slate-600">ทำตามขั้นตอนจากนำเข้าข้อมูลจนถึงส่งออกตารางสอน</p>
    </header>

    <section class="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#123e30] via-[#116047] to-[#0b6758] p-6 text-white sm:p-8">
      <CalendarDays class="pointer-events-none absolute right-12 top-1/2 hidden size-28 -translate-y-1/2 text-white/25 lg:block" :stroke-width="1" aria-hidden="true" />
      <h2 class="text-xl font-bold text-white sm:text-2xl" aria-live="polite">{{ next.text }}</h2>
      <RouterLink
        :to="next.to"
        class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 font-semibold text-primary-900 hover:bg-primary-50 focus-visible:outline-white"
      >
        {{ next.label }}
        <ArrowRight class="size-4" aria-hidden="true" />
      </RouterLink>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div class="flex items-center justify-between gap-3">
        <h2 class="font-semibold text-[#064e3b]">ความพร้อมของข้อมูล</h2>
        <span class="font-semibold">{{ readyCount }}/{{ total }} ไฟล์</span>
      </div>
      <progress
        class="mt-3 h-2 w-full accent-[#047857]"
        :value="readyCount"
        :max="total"
        aria-label="จำนวนไฟล์ที่พร้อม"
      />
      <ul v-if="dataset.missing.length" class="mt-3 flex flex-wrap gap-2 text-sm">
        <li v-for="t in dataset.missing" :key="t.id" class="rounded-full bg-amber-50 px-3 py-1 text-[#b45309]">
          ยังขาด {{ t.label ?? t.id }}
        </li>
      </ul>
      <p v-else class="mt-3 text-sm text-[#064e3b]">มีไฟล์ครบทุกประเภทแล้ว</p>
    </section>

    <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 class="font-semibold text-[#064e3b]">ขั้นตอนการทำงาน</h2>
      <ol class="mt-3 divide-y divide-slate-100">
        <li v-for="(s, i) in steps" :key="s.to" class="flex items-center gap-3 py-3">
          <component
            :is="s.done ? Check : Circle"
            class="size-5 shrink-0"
            :class="s.done ? 'text-[#047857]' : 'text-slate-400'"
            aria-hidden="true"
          />
          <div class="flex-1">
            <p class="font-medium">{{ i + 1 }}. {{ s.label }}</p>
            <p v-if="s.done" class="text-sm text-[#047857]">เสร็จแล้ว</p>
            <p v-else-if="!s.open" class="text-sm text-slate-500">{{ s.hint }}</p>
          </div>
          <RouterLink v-if="s.open" :to="s.to" class="font-semibold text-[#047857] underline">เปิด</RouterLink>
        </li>
      </ol>
    </section>

    <section class="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 class="font-semibold text-[#064e3b]">สถานะบริการ</h2>
      <span class="rounded-full px-3 py-1 text-sm font-semibold" :class="HEALTH[health].class" role="status">
        {{ HEALTH[health].text }}
      </span>
      <button
        type="button"
        class="ml-auto inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-40"
        :disabled="health === 'checking'"
        @click="checkHealth"
      >
        <RefreshCw class="size-4" aria-hidden="true" />
        ตรวจอีกครั้ง
      </button>
    </section>
  </div>
</template>