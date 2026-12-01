<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Play,
  Square,
  RotateCcw,
  CheckCircle2,
  CircleAlert,
  Clock3,
  LoaderCircle,
  SlidersHorizontal,
  Users,
  ArrowRight,
  Info,
} from '@lucide/vue'
import { isMock } from '../lib/api'
import { RULES, useJobStore } from '../stores/job'
import { useDatasetStore } from '../stores/dataset'

const job = useJobStore()
const ds = useDatasetStore()
const router = useRouter()

watch(() => job.scheduleId, (id) => {
  if (id && job.status === 'succeeded') router.push('/timetable')
})

const preparing = ref(false)
const preparationError = ref('')
const busy = computed(() =>
  preparing.value || ['submitting', 'queued', 'running'].includes(job.status),
)

const LABEL = {
  idle: 'พร้อมเริ่มจัดตาราง',
  submitting: 'กำลังส่งคำขอ',
  queued: 'กำลังรอคิว',
  running: 'กำลังจัดตารางสอน',
  succeeded: 'จัดตารางสำเร็จ',
  failed: 'จัดตารางไม่สำเร็จ',
  cancelled: 'ยกเลิกงานแล้ว',
}

const DESCRIPTION = {
  idle: 'ตรวจสอบกฎที่เลือก แล้วกดเริ่มจัดตารางเมื่อพร้อม',
  submitting: 'กำลังเตรียมและส่งข้อมูลไปยังระบบ',
  queued: 'ระบบได้รับคำขอแล้ว กำลังรอคิวประมวลผล',
  running: 'ตัวแก้ปัญหากำลังค้นหาตารางสอนที่ตรงตามเงื่อนไข',
  succeeded: 'ระบบสร้างตารางสอนเรียบร้อยแล้ว กำลังเปิดผลลัพธ์',
  failed: 'ระบบไม่สามารถสร้างตารางสอนจากเงื่อนไขชุดนี้ได้',
  cancelled: 'งานนี้ถูกยกเลิก คุณสามารถปรับกฎแล้วเริ่มใหม่ได้',
}

const homeroom = computed(() => !isMock && job.rules['class.homeroom'])
const teachers = computed(() => ds.tables.teacher?.rows ?? [])
const missingAdvisors = computed(() => homeroom.value && ds.homeroomOptions.some(
  (group) => !ds.advisorMap[group.group_id],
))
const selectedRuleCount = computed(() => RULES.filter((rule) => job.rules[rule.id]).length)
const advisorCount = computed(() =>
  ds.homeroomOptions.filter((group) => ds.advisorMap[group.group_id]).length,
)
const statusTone = computed(() => {
  if (busy.value) return 'border-blue-200 bg-blue-50 text-blue-900'
  if (job.status === 'succeeded') return 'border-emerald-200 bg-emerald-50 text-emerald-900'
  if (job.status === 'failed') return 'border-red-200 bg-red-50 text-red-900'
  if (job.status === 'cancelled') return 'border-amber-200 bg-amber-50 text-amber-900'
  return 'border-slate-200 bg-slate-50 text-slate-900'
})
const stageIndex = computed(() => {
  if (preparing.value || job.status === 'submitting') return 0
  if (job.status === 'queued') return 1
  if (job.status === 'running') return 2
  if (job.status === 'succeeded') return 3
  return -1
})
const stages = ['ส่งคำขอ', 'รอคิว', 'ประมวลผล', 'เสร็จสิ้น']

async function run() {
  if (busy.value || missingAdvisors.value || !ds.datasetId) return

  const id = ds.datasetId
  preparing.value = true
  preparationError.value = ''

  try {
    if (homeroom.value) await ds.saveAdvisors()
    await job.start(id, ds.datasetVersion)

    if (job.error?.code === 'VERSION_CONFLICT') {
      await ds.recoverVersion(job.error, id)
    }
  } catch (error) {
    try {
      await ds.recoverVersion(error, id)
      preparationError.value = error.message
    } catch (reloadError) {
      preparationError.value = reloadError.message
    }
  } finally {
    preparing.value = false
  }
}
</script>

<template>
  <main class="mx-auto w-full max-w-[1500px] space-y-6 pb-10">
    <header class="space-y-2">
      <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-primary-700">
        <span class="size-1.5 rounded-full bg-primary-600"></span>
        Schedule generator
      </div>
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">จัดตารางสอน</h1>
      <p class="max-w-3xl text-sm leading-6 text-slate-500 sm:text-base">
        กำหนดกฎและเงื่อนไขที่ต้องการ จากนั้นให้ระบบคำนวณตารางสอนให้อัตโนมัติ
      </p>
    </header>

    <section v-if="isMock" role="status"
      class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <Info class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div>
        <p class="font-semibold">กำลังใช้งานโหมดจำลอง</p>
        <p class="mt-1 text-amber-800">ผลลัพธ์ที่ได้ไม่ได้มาจากตัวแก้ปัญหาจริง</p>
      </div>
    </section>

    <section v-if="!ds.datasetId" class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
      <div class="mx-auto max-w-lg py-5 text-center">
        <div class="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-50 text-primary-700">
          <SlidersHorizontal class="size-7" aria-hidden="true" />
        </div>
        <h2 class="mt-4 text-xl font-bold text-slate-900">ยังไม่มีชุดข้อมูลที่ยืนยันแล้ว</h2>
        <p v-if="ds.saveError" role="alert" class="mt-2 text-sm text-red-700">{{ ds.saveError }}</p>
        <p class="mt-2 text-sm leading-6 text-slate-500">
          กรุณานำเข้าข้อมูลให้ครบ ตรวจสอบข้อผิดพลาด และยืนยันชุดข้อมูลก่อนเริ่มจัดตารางสอน
        </p>
        <RouterLink to="/validate"
          class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-800">
          ไปหน้าตรวจสอบข้อมูล <ArrowRight class="size-4" aria-hidden="true" />
        </RouterLink>
      </div>
    </section>

    <template v-else>
      <div class="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(19rem,23rem)]">
        <div class="min-w-0 space-y-5">
          <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div class="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary-700">
                  <SlidersHorizontal class="size-4" aria-hidden="true" />
                  Configuration
                </div>
                <h2 class="mt-1 text-lg font-bold text-slate-900">กฎและเงื่อนไขการจัดตาราง</h2>
                <p class="mt-1 text-sm text-slate-500">เปิดใช้เฉพาะเงื่อนไขที่ต้องการให้ระบบนำไปคำนวณ</p>
              </div>
              <span class="rounded-full bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary-800">
                เปิดใช้ {{ selectedRuleCount }} / {{ RULES.length }} กฎ
              </span>
            </div>

            <div class="mt-4 flex flex-wrap items-center gap-2">
              <button type="button"
                class="min-h-9 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-primary-400 hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="busy || selectedRuleCount === RULES.length" @click="job.setAll(true)">
                เปิดทุกกฎ
              </button>
              <button type="button"
                class="min-h-9 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="busy || selectedRuleCount === 0" @click="job.setAll(false)">
                ปิดทุกกฎ
              </button>
              <p class="ml-auto text-xs text-slate-400">เปลี่ยนกฎได้ก่อนเริ่มหรือหลังงานเสร็จ</p>
            </div>

            <ul class="mt-4 grid gap-3 md:grid-cols-2">
              <li v-for="(rule, index) in RULES" :key="rule.id">
                <label
                  class="flex h-full cursor-pointer items-start gap-3 rounded-xl border p-4 transition"
                  :class="job.rules[rule.id]
                    ? 'border-primary-300 bg-primary-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'"
                  :aria-disabled="busy">
                  <input v-model="job.rules[rule.id]" type="checkbox"
                    class="mt-0.5 size-4 shrink-0 accent-primary-700"
                    :disabled="busy" />
                  <span class="min-w-0 flex-1">
                    <span class="flex items-center gap-2">
                      <span class="grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold"
                        :class="job.rules[rule.id] ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-500'">
                        {{ index + 1 }}
                      </span>
                      <span class="font-semibold text-slate-900">{{ rule.label }}</span>
                    </span>
                    <span class="mt-2 block text-sm leading-5 text-slate-500">{{ rule.desc }}</span>
                    <span class="mt-3 inline-flex rounded-md px-2 py-1 text-[11px] font-bold"
                      :class="job.rules[rule.id] ? 'bg-primary-100 text-primary-800' : 'bg-slate-100 text-slate-500'">
                      {{ job.rules[rule.id] ? 'เปิดใช้งาน' : 'ปิดใช้งาน' }}
                    </span>
                  </span>
                </label>
              </li>
            </ul>
          </section>

          <section v-if="homeroom" class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                  <Users class="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 class="font-bold text-slate-900">กำหนดครูที่ปรึกษาประจำกลุ่ม</h2>
                  <p class="mt-1 text-sm text-slate-500">เลือกครูที่รับผิดชอบโฮมรูมของแต่ละกลุ่มให้ครบ</p>
                </div>
              </div>
              <span class="rounded-full px-3 py-1.5 text-xs font-bold"
                :class="missingAdvisors ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'">
                {{ advisorCount }} / {{ ds.homeroomOptions.length }} กลุ่ม
              </span>
            </div>

            <div class="mt-4 space-y-3">
              <label v-for="group in ds.homeroomOptions" :key="group.group_id"
                class="grid gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(15rem,1.2fr)] sm:items-center"
                :class="ds.advisorMap[group.group_id] ? 'border-slate-200' : 'border-red-200 bg-red-50/40'">
                <span class="min-w-0">
                  <span class="block text-sm font-semibold text-slate-900">{{ group.group_name || group.group_id }}</span>
                  <span class="mt-0.5 block text-xs text-slate-500">รหัสกลุ่ม: {{ group.group_id }}</span>
                </span>
                <select v-model="ds.advisorMap[group.group_id]" :disabled="busy" required
                  class="min-h-10 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                  :class="ds.advisorMap[group.group_id] ? 'border-slate-300' : 'border-red-300'">
                  <option :value="undefined" disabled>เลือกครูที่ปรึกษา</option>
                  <option v-for="teacher in teachers" :key="teacher.teacher_id" :value="teacher.teacher_id">
                    {{ teacher.teacher_name || teacher.teacher_id }}
                  </option>
                </select>
              </label>
            </div>

            <p v-if="!teachers.length" class="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
              ไม่พบรายชื่อครูในชุดข้อมูล กรุณากลับไปตรวจสอบไฟล์ข้อมูลครู
            </p>
            <p v-else-if="missingAdvisors" class="mt-3 text-sm text-red-700">
              กรุณาเลือกครูที่ปรึกษาให้ครบทุกกลุ่มก่อนเริ่มจัดตาราง
            </p>
            <p v-else class="mt-3 text-sm text-emerald-700">
              กำหนดครูที่ปรึกษาครบแล้ว
            </p>
          </section>
        </div>

        <aside class="space-y-5 xl:sticky xl:top-5">
          <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-live="polite">
            <div class="border-b border-slate-100 p-4 sm:p-5">
              <div class="flex items-center justify-between gap-3">
                <h2 class="font-bold text-slate-900">สถานะการจัดตาราง</h2>
                <span class="rounded-full px-2.5 py-1 text-xs font-bold"
                  :class="busy ? 'bg-blue-50 text-blue-800' : job.status === 'succeeded' ? 'bg-emerald-50 text-emerald-800' : job.status === 'failed' ? 'bg-red-50 text-red-800' : job.status === 'cancelled' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'">
                  {{ LABEL[job.status] || 'ไม่ทราบสถานะ' }}
                </span>
              </div>

              <div class="mt-4 rounded-xl border p-4" :class="statusTone">
                <div class="flex items-center gap-3">
                  <LoaderCircle v-if="busy" class="size-6 shrink-0 animate-spin" aria-hidden="true" />
                  <CheckCircle2 v-else-if="job.status === 'succeeded'" class="size-6 shrink-0" aria-hidden="true" />
                  <CircleAlert v-else-if="job.status === 'failed'" class="size-6 shrink-0" aria-hidden="true" />
                  <Clock3 v-else class="size-6 shrink-0" aria-hidden="true" />
                  <div class="min-w-0">
                    <p class="font-bold">{{ preparing ? 'กำลังเตรียมข้อมูล' : LABEL[job.status] }}</p>
                    <p class="mt-1 text-xs leading-5 opacity-80">{{ preparing ? 'กำลังบันทึกการกำหนดครูที่ปรึกษาและเตรียมส่งงาน' : DESCRIPTION[job.status] }}</p>
                  </div>
                </div>
                <p v-if="job.status !== 'idle' && !preparing" class="mt-3 border-t border-current/10 pt-3 text-sm tabular-nums opacity-80">
                  เวลาที่ใช้ {{ job.elapsed.toFixed(1) }} วินาที
                </p>
              </div>

              <ol v-if="busy || job.status === 'succeeded'" class="mt-5 space-y-3">
                <li v-for="(stage, index) in stages" :key="stage" class="flex items-center gap-3">
                  <span class="grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold"
                    :class="index < stageIndex ? 'bg-emerald-100 text-emerald-800' : index === stageIndex ? 'bg-primary-700 text-white' : 'bg-slate-100 text-slate-400'">
                    {{ index < stageIndex ? '✓' : index + 1 }}
                  </span>
                  <span class="text-sm"
                    :class="index <= stageIndex ? 'font-semibold text-slate-900' : 'text-slate-400'">{{ stage }}</span>
                  <span v-if="index === stageIndex && busy" class="ml-auto text-xs font-medium text-primary-700">กำลังดำเนินการ</span>
                </li>
              </ol>

              <p v-if="job.stale" class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-800">
                ผลลัพธ์นี้สร้างจากกฎชุดก่อนหน้า หากต้องการผลตามกฎปัจจุบัน กรุณาเริ่มจัดตารางใหม่
              </p>

              <div v-if="preparationError || job.error" role="alert"
                class="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <p class="font-semibold">เกิดปัญหาระหว่างดำเนินการ</p>
                <p class="mt-1 break-words">{{ preparationError || job.error.message }}</p>
                <p v-if="job.error?.code" class="mt-2 font-mono text-xs">{{ job.error.code }}</p>
                <details v-if="job.error?.details" class="mt-2">
                  <summary class="cursor-pointer text-xs font-semibold">ดูรายละเอียดเพิ่มเติม</summary>
                  <pre class="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs">{{ JSON.stringify(job.error.details, null, 2) }}</pre>
                </details>
              </div>
            </div>

            <div class="space-y-3 p-4 sm:p-5">
              <div class="flex items-center justify-between text-sm">
                <span class="text-slate-500">กฎที่เปิดใช้งาน</span>
                <span class="font-bold tabular-nums text-slate-900">{{ selectedRuleCount }} / {{ RULES.length }}</span>
              </div>
              <div v-if="homeroom" class="flex items-center justify-between text-sm">
                <span class="text-slate-500">ครูที่ปรึกษา</span>
                <span class="font-bold tabular-nums" :class="missingAdvisors ? 'text-red-700' : 'text-emerald-700'">
                  {{ advisorCount }} / {{ ds.homeroomOptions.length }}
                </span>
              </div>

              <button v-if="!busy" type="button"
                class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="missingAdvisors" @click="run">
                <Play v-if="job.status === 'idle'" class="size-4" aria-hidden="true" />
                <RotateCcw v-else class="size-4" aria-hidden="true" />
                {{ job.status === 'idle' ? 'เริ่มจัดตารางสอน' : 'เริ่มจัดตารางใหม่' }}
              </button>

              <button v-else-if="!preparing && job.jobId" type="button"
                class="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50"
                @click="job.cancel()">
                <Square class="size-4" aria-hidden="true" /> ยกเลิกการจัดตาราง
              </button>

              <RouterLink v-if="job.status === 'succeeded'" to="/timetable"
                class="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary-700 px-4 py-2.5 text-sm font-bold text-primary-700 transition hover:bg-primary-50">
                ดูตารางสอนที่สร้างแล้ว <ArrowRight class="size-4" aria-hidden="true" />
              </RouterLink>

              <p v-if="missingAdvisors" class="text-center text-xs leading-5 text-red-700">
                ต้องกำหนดครูที่ปรึกษาให้ครบก่อนจึงจะเริ่มได้
              </p>
            </div>
          </section>

          <section class="rounded-2xl border border-slate-200 bg-white p-4">
            <div class="flex items-center gap-2">
              <Info class="size-4 text-slate-400" aria-hidden="true" />
              <h3 class="text-sm font-bold text-slate-800">คำแนะนำ</h3>
            </div>
            <ul class="mt-3 space-y-2 text-xs leading-5 text-slate-500">
              <li>• ตรวจสอบกฎให้ตรงกับข้อกำหนดของสถานศึกษา</li>
              <li>• หากเปิดใช้โฮมรูม ต้องกำหนดครูที่ปรึกษาให้ครบทุกกลุ่ม</li>
              <li>• ระหว่างระบบกำลังประมวลผล จะไม่สามารถเปลี่ยนกฎได้</li>
              <li>• หากจัดตารางไม่สำเร็จ ลองตรวจสอบเงื่อนไขที่อาจขัดแย้งกัน</li>
            </ul>
          </section>
        </aside>
      </div>
    </template>
  </main>
</template>
