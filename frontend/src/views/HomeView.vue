<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Cpu,
  Database,
  Download,
  LockKeyhole,
  RefreshCw,
  Server,
  Upload,
} from '@lucide/vue'
import { FILE_TYPES } from '../lib/fileTypes'
import { useDatasetStore } from '../stores/dataset'
import { useJobStore } from '../stores/job'

const dataset = useDatasetStore()
const job = useJobStore()

const total = FILE_TYPES.length
const readyCount = computed(() => total - dataset.missing.length)
const saved = computed(() => Boolean(dataset.datasetId))
const hasSchedule = computed(() => saved.value && Boolean(job.scheduleId))
const solving = computed(() => ['submitting', 'queued', 'running'].includes(job.status))

const next = computed(() => {
  if (solving.value) return { to: '/generate', label: 'ดูความคืบหน้า', text: 'ระบบกำลังจัดตารางสอน', detail: 'ติดตามสถานะการประมวลผลได้ที่หน้าจัดตารางสอน' }
  if (hasSchedule.value) return { to: '/timetable', label: 'เปิดตารางสอน', text: 'ตารางสอนของคุณพร้อมแล้ว', detail: 'ตรวจสอบผลลัพธ์ก่อนส่งออกเป็นไฟล์ได้เลย' }
  if (saved.value) return { to: '/generate', label: 'เริ่มจัดตารางสอน', text: 'ชุดข้อมูลพร้อมสำหรับการจัดตาราง', detail: 'เลือกเงื่อนไขการจัดตาราง แล้วเริ่มให้ระบบคำนวณได้เลย' }
  if (dataset.ready) return { to: '/validate', label: 'ตรวจสอบข้อมูล', text: 'นำเข้าข้อมูลครบทุกประเภทแล้ว', detail: 'ตรวจสอบข้อผิดพลาดและยืนยันข้อมูลก่อนเริ่มจัดตาราง' }
  return { to: '/upload', label: 'นำเข้าข้อมูล', text: 'เริ่มต้นสร้างตารางสอนของคุณ', detail: `นำเข้าไฟล์ข้อมูลทั้ง ${total} ประเภท เพื่อให้ระบบพร้อมตรวจสอบ` }
})

const currentStep = computed(() => {
  if (hasSchedule.value) return 3
  if (solving.value || saved.value) return 2
  if (dataset.ready) return 1
  return 0
})

const steps = computed(() => [
  { to: '/upload', label: 'นำเข้าข้อมูล', description: 'อัปโหลดไฟล์ข้อมูล 7 ประเภท', icon: Upload, done: dataset.ready, open: true, hint: '' },
  { to: '/validate', label: 'ตรวจสอบข้อมูล', description: 'ตรวจข้อผิดพลาดและยืนยันชุดข้อมูล', icon: ClipboardCheck, done: saved.value, open: dataset.ready, hint: 'ต้องนำเข้าข้อมูลให้ครบก่อน' },
  { to: '/generate', label: 'จัดตารางสอน', description: 'กำหนดเงื่อนไขและให้ระบบคำนวณ', icon: Cpu, done: hasSchedule.value, open: saved.value, hint: 'ต้องตรวจสอบและยืนยันข้อมูลก่อน' },
  { to: '/export', label: 'ส่งออกผลลัพธ์', description: 'ดาวน์โหลดตารางสอนที่สร้างสำเร็จ', icon: Download, done: false, open: hasSchedule.value, hint: 'ต้องจัดตารางสอนให้สำเร็จก่อน' },
])

const jobInfo = computed(() => {
  const states = {
    submitting: ['กำลังส่งคำขอ', 'bg-blue-50 text-blue-700'],
    queued: ['รอคิวประมวลผล', 'bg-amber-50 text-amber-700'],
    running: ['กำลังจัดตาราง', 'bg-blue-50 text-blue-700'],
    succeeded: ['จัดตารางสำเร็จ', 'bg-emerald-50 text-emerald-700'],
    failed: ['จัดตารางไม่สำเร็จ', 'bg-red-50 text-red-700'],
    cancelled: ['ยกเลิกแล้ว', 'bg-slate-100 text-slate-600'],
  }
  return states[job.status] || (hasSchedule.value
    ? ['มีตารางสอนพร้อมใช้งาน', 'bg-emerald-50 text-emerald-700']
    : ['ยังไม่ได้เริ่มจัดตาราง', 'bg-slate-100 text-slate-600'])
})

const HEALTH = {
  checking: { text: 'กำลังตรวจสอบ', description: 'กำลังติดต่อเซิร์ฟเวอร์', class: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  ready: { text: 'พร้อมใช้งาน', description: 'เซิร์ฟเวอร์ตอบสนองตามปกติ', class: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  attention: { text: 'ต้องตรวจสอบ', description: 'เซิร์ฟเวอร์ตอบกลับ แต่สถานะยังไม่ปกติ', class: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  down: { text: 'เชื่อมต่อไม่ได้', description: 'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้ในขณะนี้', class: 'bg-red-50 text-red-700', dot: 'bg-red-500' },
}
const health = ref('checking')
const healthInfo = computed(() => HEALTH[health.value])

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
  <div class="mx-auto w-full max-w-[1600px] space-y-6 lg:space-y-8">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div class="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary-700">
          <span class="size-1.5 rounded-full bg-primary-600"></span>
          Workspace overview
        </div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">
          ภาพรวมระบบจัดตารางสอน
        </h1>
        <p class="mt-2 text-sm text-slate-500 sm:text-base">
          จัดการข้อมูล ตรวจสอบความพร้อม และติดตามการสร้างตารางสอนในหน้าเดียว
        </p>
      </div>
      <div class="flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-500 shadow-sm sm:self-auto">
        <CalendarDays class="size-4 text-primary-700" aria-hidden="true" />
        AI Scheduling Workspace
      </div>
    </header>

    <section class="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-[#073b2d] via-[#075c45] to-[#087a61] px-5 py-7 text-white shadow-xl shadow-emerald-950/10 sm:px-8 sm:py-9 xl:px-10">
      <div class="pointer-events-none absolute inset-0 -z-10 opacity-20" aria-hidden="true"
        style="background-image: linear-gradient(rgb(255 255 255 / 0.12) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255 / 0.12) 1px, transparent 1px); background-size: 36px 36px;">
      </div>
      <div class="pointer-events-none absolute -right-20 -top-28 -z-10 size-80 rounded-full border border-white/10" aria-hidden="true"></div>
      <div class="pointer-events-none absolute -right-4 -top-12 -z-10 size-56 rounded-full border border-white/10" aria-hidden="true"></div>

      <div class="grid items-center gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div class="max-w-2xl">
          <div class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-emerald-50">
            <span class="size-1.5 rounded-full bg-emerald-300"></span>
            ขั้นตอนถัดไปของคุณ
          </div>
          <h2 class="mt-5 text-2xl font-bold leading-tight text-white sm:text-3xl lg:text-4xl" aria-live="polite">
            {{ next.text }}
          </h2>
          <p class="mt-3 max-w-xl text-sm leading-7 text-emerald-50/85 sm:text-base">
            {{ next.detail }}
          </p>
          <RouterLink
            :to="next.to"
            class="mt-6 inline-flex min-h-12 items-center gap-3 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emerald-900 shadow-lg shadow-black/10 transition hover:-translate-y-0.5 hover:bg-emerald-50 focus-visible:outline-white"
          >
            {{ next.label }}
            <ArrowRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </div>

        <div class="hidden rounded-2xl border border-white/15 bg-white/10 p-4 shadow-2xl shadow-emerald-950/20 backdrop-blur-sm xl:block" aria-hidden="true">
          <div class="mb-4 flex items-center justify-between">
            <div>
              <p class="text-sm font-bold text-white">ตารางเรียนรายสัปดาห์</p>
              <p class="mt-0.5 text-[11px] text-emerald-100/70">WEEKLY SCHEDULE</p>
            </div>
            <div class="grid size-9 place-items-center rounded-xl bg-white/15">
              <CalendarDays class="size-5 text-white" />
            </div>
          </div>
          <div class="grid grid-cols-[42px_repeat(5,minmax(0,1fr))] gap-1.5 text-center text-[10px]">
            <span></span>
            <span v-for="day in ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.']" :key="day" class="pb-1 font-semibold text-emerald-100">{{ day }}</span>
            <template v-for="period in 5" :key="period">
              <span class="flex items-center justify-center text-emerald-100/60">{{ period }}</span>
              <span v-for="day in 5" :key="day" class="h-7 rounded-md"
                :class="(period + day) % 4 === 0 ? 'bg-emerald-200/80' : (period * day) % 3 === 0 ? 'bg-white/25' : 'bg-white/10'">
              </span>
            </template>
          </div>
          <div class="mt-4 flex items-center gap-4 text-[10px] text-emerald-50/75">
            <span class="flex items-center gap-1.5"><i class="size-2 rounded-sm bg-emerald-200"></i>คาบเรียน</span>
            <span class="flex items-center gap-1.5"><i class="size-2 rounded-sm bg-white/30"></i>ช่วงว่าง</span>
          </div>
        </div>
      </div>
    </section>

    <section class="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4" aria-label="สรุปสถานะระบบ">
      <article class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-sm font-medium text-slate-500">ไฟล์ข้อมูลที่พร้อม</p>
            <p class="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{{ readyCount }}<span class="ml-1 text-base font-semibold text-slate-400">/ {{ total }}</span></p>
          </div>
          <div class="grid size-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <Database class="size-5" aria-hidden="true" />
          </div>
        </div>
        <div class="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
          <div class="h-full rounded-full bg-emerald-600 transition-[width] duration-500" :style="{ width: `${(readyCount / total) * 100}%` }"></div>
        </div>
        <p class="mt-2 text-xs text-slate-500">{{ dataset.ready ? 'นำเข้าครบทุกประเภทแล้ว' : `ยังขาดอีก ${total - readyCount} ประเภท` }}</p>
      </article>

      <article class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-sm font-medium text-slate-500">สถานะชุดข้อมูล</p>
            <p class="mt-2 text-lg font-bold text-slate-900">{{ saved ? 'บันทึกบนระบบแล้ว' : dataset.ready ? 'รอยืนยันข้อมูล' : 'ยังไม่ครบ' }}</p>
          </div>
          <div class="grid size-11 place-items-center rounded-xl bg-sky-50 text-sky-700">
            <ClipboardCheck class="size-5" aria-hidden="true" />
          </div>
        </div>
        <p class="mt-4 text-xs leading-5 text-slate-500">{{ saved ? 'พร้อมนำไปใช้สร้างตารางสอน' : dataset.ready ? 'ไปตรวจสอบและยืนยันก่อนเริ่มจัดตาราง' : 'นำเข้าไฟล์ให้ครบทั้ง 7 ประเภท' }}</p>
      </article>

      <article class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-sm font-medium text-slate-500">สถานะการจัดตาราง</p>
            <p class="mt-2 text-lg font-bold text-slate-900">{{ solving ? 'กำลังดำเนินการ' : hasSchedule ? 'สำเร็จแล้ว' : 'ยังไม่เริ่ม' }}</p>
          </div>
          <div class="grid size-11 place-items-center rounded-xl bg-violet-50 text-violet-700">
            <Cpu class="size-5" aria-hidden="true" />
          </div>
        </div>
        <div class="mt-4">
          <span class="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold" :class="jobInfo[1]">{{ jobInfo[0] }}</span>
        </div>
      </article>

      <article class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50">
        <div class="flex items-start justify-between gap-3">
          <div>
            <p class="text-sm font-medium text-slate-500">บริการ Backend</p>
            <p class="mt-2 text-lg font-bold text-slate-900">{{ healthInfo.text }}</p>
          </div>
          <div class="grid size-11 place-items-center rounded-xl bg-amber-50 text-amber-700">
            <Server class="size-5" aria-hidden="true" />
          </div>
        </div>
        <div class="mt-4 flex items-center justify-between gap-2">
          <span class="flex items-center gap-2 text-xs text-slate-500">
            <span class="size-2 rounded-full" :class="healthInfo.dot"></span>
            {{ healthInfo.description }}
          </span>
          <button type="button" class="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            :disabled="health === 'checking'" aria-label="ตรวจสอบสถานะ Backend อีกครั้ง" @click="checkHealth">
            <RefreshCw class="size-4" :class="{ 'animate-spin': health === 'checking' }" aria-hidden="true" />
          </button>
        </div>
      </article>
    </section>

    <div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.85fr)]">
      <section class="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/50">
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
          <div>
            <p class="text-xs font-bold uppercase tracking-[0.15em] text-primary-700">Your workflow</p>
            <h2 class="mt-1 text-lg font-bold text-slate-900">ขั้นตอนการทำงาน</h2>
            <p class="mt-1 text-sm text-slate-500">ดำเนินการตามลำดับเพื่อป้องกันข้อมูลไม่ครบ</p>
          </div>
          <span class="rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-800">ขั้นที่ {{ Math.min(currentStep + 1, steps.length) }} / {{ steps.length }}</span>
        </div>

        <ol class="divide-y divide-slate-100 px-5 sm:px-6">
          <li v-for="(s, i) in steps" :key="s.to" class="relative flex gap-4 py-5">
            <div class="relative z-10 grid size-11 shrink-0 place-items-center rounded-xl"
              :class="s.done ? 'bg-emerald-100 text-emerald-700' : s.open ? i === currentStep ? 'bg-primary-700 text-white shadow-lg shadow-primary-700/20' : 'bg-slate-100 text-slate-500' : 'bg-slate-100 text-slate-400'">
              <Check v-if="s.done" class="size-5" :stroke-width="2.5" aria-hidden="true" />
              <LockKeyhole v-else-if="!s.open" class="size-5" aria-hidden="true" />
              <component v-else :is="s.icon" class="size-5" aria-hidden="true" />
            </div>
            <div class="min-w-0 flex-1 pt-0.5">
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="font-semibold" :class="s.open ? 'text-slate-900' : 'text-slate-400'">{{ i + 1 }}. {{ s.label }}</h3>
                <span v-if="s.done" class="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">เสร็จแล้ว</span>
                <span v-else-if="!s.open" class="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">ยังไม่เปิด</span>
                <span v-else-if="i === currentStep" class="rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-700">ขั้นตอนปัจจุบัน</span>
              </div>
              <p class="mt-1 text-sm" :class="s.open ? 'text-slate-500' : 'text-slate-400'">{{ s.open ? s.description : s.hint }}</p>
            </div>
            <RouterLink v-if="s.open" :to="s.to" class="mt-1 inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-primary-700 transition hover:bg-primary-50">
              เปิด <ArrowUpRight class="size-4" aria-hidden="true" />
            </RouterLink>
            <span v-else class="mt-2 inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-400">
              <LockKeyhole class="size-3.5" aria-hidden="true" /> ล็อก
            </span>
          </li>
        </ol>
      </section>

      <div class="space-y-6">
        <section class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50 sm:p-6">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-xs font-bold uppercase tracking-[0.15em] text-primary-700">Data readiness</p>
              <h2 class="mt-1 text-lg font-bold text-slate-900">ความพร้อมของข้อมูล</h2>
            </div>
            <div class="grid size-10 place-items-center rounded-xl bg-primary-50 text-primary-700">
              <Database class="size-5" aria-hidden="true" />
            </div>
          </div>

          <div class="mt-5 flex items-end justify-between gap-3">
            <p class="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">{{ readyCount }}<span class="ml-1 text-base font-medium text-slate-400">/ {{ total }}</span></p>
            <p class="pb-1 text-xs font-semibold text-slate-500">{{ Math.round((readyCount / total) * 100) }}% complete</p>
          </div>
          <div class="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div class="h-full rounded-full bg-linear-to-r from-emerald-500 to-teal-500 transition-[width] duration-500" :style="{ width: `${(readyCount / total) * 100}%` }"></div>
          </div>

          <div class="mt-5">
            <div class="mb-2 flex items-center justify-between">
              <p class="text-sm font-semibold text-slate-700">{{ dataset.ready ? 'นำเข้าครบทุกประเภท' : 'ประเภทไฟล์ที่ยังขาด' }}</p>
              <span class="text-xs text-slate-400">{{ dataset.missing.length ? `${dataset.missing.length} รายการ` : 'ครบแล้ว' }}</span>
            </div>
            <ul v-if="dataset.missing.length" class="flex flex-wrap gap-2">
              <li v-for="t in dataset.missing" :key="t.id" class="inline-flex items-center gap-1.5 rounded-lg border border-amber-100 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800">
                <CircleAlert class="size-3.5" aria-hidden="true" />
                {{ t.label ?? t.id }}
              </li>
            </ul>
            <div v-else class="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-3 text-sm font-medium text-emerald-800">
              <CircleCheck class="size-5 shrink-0" aria-hidden="true" />
              ข้อมูลครบทั้ง {{ total }} ประเภทแล้ว
            </div>
          </div>

          <RouterLink to="/upload" class="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-primary-200 hover:bg-primary-50 hover:text-primary-800">
            จัดการไฟล์ข้อมูล <ArrowRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </section>

        <section class="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/50 sm:p-6">
          <div class="flex items-center gap-3">
            <div class="grid size-10 place-items-center rounded-xl bg-violet-50 text-violet-700">
              <Cpu class="size-5" aria-hidden="true" />
            </div>
            <div class="min-w-0">
              <h2 class="font-bold text-slate-900">การประมวลผลล่าสุด</h2>
              <p class="text-xs text-slate-500">สถานะงานจัดตารางสอน</p>
            </div>
            <span class="ml-auto size-2.5 rounded-full" :class="solving ? 'animate-pulse bg-blue-500' : hasSchedule ? 'bg-emerald-500' : 'bg-slate-300'"></span>
          </div>
          <div class="mt-4 rounded-xl bg-slate-50 p-4">
            <span class="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold" :class="jobInfo[1]">{{ jobInfo[0] }}</span>
            <p v-if="solving" class="mt-2 text-sm text-slate-600">ระบบกำลังคำนวณตารางสอน สามารถติดตามรายละเอียดได้ที่หน้าจัดตาราง</p>
            <p v-else-if="hasSchedule" class="mt-2 text-sm text-slate-600">สร้างตารางสำเร็จแล้ว สามารถเปิดดูหรือส่งออกผลลัพธ์ได้</p>
            <p v-else-if="job.status === 'failed'" class="mt-2 text-sm text-slate-600">{{ job.error?.message || 'เกิดข้อผิดพลาดระหว่างจัดตาราง ลองตรวจสอบข้อมูลและเริ่มใหม่อีกครั้ง' }}</p>
            <p v-else class="mt-2 text-sm text-slate-600">เมื่อยืนยันชุดข้อมูลแล้ว คุณสามารถเริ่มให้ระบบจัดตารางสอนได้</p>
          </div>
          <RouterLink to="/generate" class="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 hover:text-primary-900">
            ไปหน้าจัดตารางสอน <ArrowRight class="size-4" aria-hidden="true" />
          </RouterLink>
        </section>
      </div>
    </div>

    <section class="relative overflow-hidden rounded-2xl border border-emerald-200 bg-linear-to-br from-emerald-50 via-white to-teal-50 dark:from-[#132720] dark:via-[#132226] dark:to-[#111c2e] p-5 shadow-sm sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-6">
      <div class="flex items-start gap-4">
        <span class="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-700 text-white shadow-sm">
          <BookOpen class="size-6" aria-hidden="true" />
        </span>
        <div class="min-w-0">
          <p class="text-xs font-bold uppercase tracking-[0.15em] text-emerald-700">Help center</p>
          <h2 class="mt-1 text-lg font-bold text-slate-900">มือใหม่ใช้งานระบบ? อ่านคู่มือได้ที่นี่</h2>
          <p class="mt-1 max-w-2xl text-sm leading-6 text-slate-600">ดูวิธีเตรียมไฟล์ทั้ง 7 ประเภท ตรวจสอบข้อมูล ตั้งเงื่อนไขจัดตาราง และส่งออกผลลัพธ์ทีละขั้นตอน</p>
        </div>
      </div>
      <RouterLink to="/guide" class="mt-4 inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 sm:mt-0 sm:w-auto">
        เปิดคู่มือการใช้งาน <ArrowRight class="size-4" aria-hidden="true" />
      </RouterLink>
    </section>

    <footer class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-4 text-xs text-slate-400">
      <span>AI Scheduling System</span>
      <span>ระบบจัดตารางสอนอัตโนมัติ</span>
    </footer>
  </div>
</template>
