<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Play, Square, RotateCcw } from '@lucide/vue'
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
const busy = computed(() => preparing.value || ['submitting', 'queued', 'running'].includes(job.status))
const LABEL = {
  idle: 'ยังไม่เริ่ม',
  submitting: 'กำลังส่งงาน',
  queued: 'รอคิว',
  running: 'กำลังประมวลผล',
  succeeded: 'สำเร็จ',
  failed: 'ล้มเหลว',
  cancelled: 'ยกเลิกแล้ว',
}
const homeroom = computed(() => !isMock && job.rules['class.homeroom'])
const teachers = computed(() => ds.tables.teacher?.rows ?? [])
const missingAdvisors = computed(() => homeroom.value && ds.homeroomOptions.some(
  (group) => !ds.advisorMap[group.group_id],
))

async function run() {
  if (busy.value || missingAdvisors.value) return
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
  <div class="space-y-5">
    <p v-if="isMock" class="rounded-xl bg-amber-50 px-4 py-2 text-amber-700" role="status">
      โหมดจำลอง: ผลลัพธ์ไม่ได้มาจากตัวแก้ปัญหาจริง
    </p>

    <section v-if="!ds.datasetId" class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h1 class="text-2xl font-bold">จัดตารางสอน</h1>
      <p class="mt-2 text-slate-600">ยังไม่มีชุดข้อมูลที่ยืนยันแล้ว กรุณานำเข้าและตรวจสอบข้อมูลก่อน</p>
      <RouterLink to="/validate" class="mt-4 inline-block rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600">
        ไปหน้าตรวจสอบข้อมูล
      </RouterLink>
    </section>

    <template v-else>
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 class="text-2xl font-bold">จัดตารางสอน</h1>
        <p class="mt-1 text-sm text-slate-500">ชุดข้อมูล {{ ds.datasetId }} · เวอร์ชัน {{ ds.datasetVersion }}</p>

        <div class="mt-4 flex flex-wrap gap-2">
          <button class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40" :disabled="busy" @click="job.setAll(true)">เปิดทุกกฎ</button>
          <button class="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40" :disabled="busy" @click="job.setAll(false)">ปิดทุกกฎ (baseline)</button>
        </div>

        <ul class="mt-3 space-y-2">
          <li v-for="r in RULES" :key="r.id">
            <label class="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 hover:bg-primary-50">
              <input v-model="job.rules[r.id]" type="checkbox" class="mt-1.5 size-4" :disabled="busy" />
              <span>
                <span class="font-semibold">{{ r.label }}</span>
                <span class="block text-sm text-slate-600">{{ r.desc }}</span>
              </span>
            </label>
          </li>
        </ul>

        <fieldset v-if="homeroom" class="mt-4 space-y-2" :disabled="busy">
          <legend class="font-semibold">ครูที่ปรึกษาประจำกลุ่ม</legend>
          <label v-for="group in ds.homeroomOptions" :key="group.group_id" class="block text-sm">
            {{ group.group_name || group.group_id }}
            <select v-model="ds.advisorMap[group.group_id]" class="ml-2 rounded-lg border px-3 py-2"
              :class="ds.advisorMap[group.group_id] ? 'border-green-700' : 'border-red-700'" required>
              <option :value="undefined" disabled>เลือกครูที่ปรึกษา</option>
              <option v-for="teacher in teachers" :key="teacher.teacher_id" :value="teacher.teacher_id">
                {{ teacher.teacher_name || teacher.teacher_id }}
              </option>
            </select>
          </label>
          <p v-if="missingAdvisors" class="text-sm text-red-700">กรุณาเลือกครูที่ปรึกษาให้ครบทุกกลุ่ม</p>
        </fieldset>

        <label class="mt-4 block text-sm">
          Seed
          <input v-model.number="job.seed" type="number" min="0" class="mt-1 w-32 rounded-lg border border-slate-300 px-3 py-2" :disabled="busy" />
        </label>
      </section>

      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-live="polite">
        <h2 class="text-lg font-bold">สถานะงาน</h2>
        <p class="mt-2 text-xl font-semibold">{{ LABEL[job.status] }}</p>
        <p v-if="job.status !== 'idle'" class="text-sm text-slate-500">ใช้เวลา {{ job.elapsed.toFixed(1) }} วินาที</p>

        <p v-if="job.stale" class="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-amber-700">
          ผลลัพธ์นี้ใช้กฎชุดก่อนหน้า หากต้องการผลตามกฎที่เลือกตอนนี้ให้เริ่มใหม่
        </p>
        <p v-if="preparationError" role="alert" class="mt-3 text-red-700">{{ preparationError }}</p>
        <div v-if="job.error" role="alert" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-red-700">
          <p><span v-if="job.error.code" class="font-mono">{{ job.error.code }}: </span>{{ job.error.message }}</p>
          <pre v-if="job.error.details" class="mt-1 overflow-x-auto text-xs">{{ JSON.stringify(job.error.details, null, 2) }}</pre>
        </div>

        <div class="mt-4 flex flex-wrap gap-3">
          <button v-if="!busy" class="flex items-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600"  :disabled="missingAdvisors" @click="run">
            <component :is="job.status === 'idle' ? Play : RotateCcw" class="size-4" />
            {{ job.status === 'idle' ? 'เริ่มจัดตาราง' : 'เริ่มใหม่' }}
          </button>
          <button v-else-if="!preparing && job.jobId" class="flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2.5 font-semibold text-red-700 hover:bg-red-50" @click="job.cancel()">
            <Square class="size-4" /> ยกเลิก
          </button>
          <RouterLink v-if="job.status === 'succeeded'" to="/timetable" class="rounded-lg border border-primary-700 px-4 py-2.5 font-semibold text-primary-700 hover:bg-primary-50">
            ดูตารางสอน
          </RouterLink>
        </div>
      </section>
    </template>
  </div>
</template>