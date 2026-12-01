<script setup>
import { computed } from 'vue'
import { Play, Square, RotateCcw } from '@lucide/vue'
import { isMock } from '../lib/api'
import { RULES, useJobStore } from '../stores/job'
import { useDatasetStore } from '../stores/dataset'

const job = useJobStore()
const ds = useDatasetStore()
const busy = computed(() => ['submitting', 'queued', 'running'].includes(job.status))
const LABEL = {
  idle: 'ยังไม่เริ่ม',
  submitting: 'กำลังส่งงาน',
  queued: 'รอคิว',
  running: 'กำลังประมวลผล',
  succeeded: 'สำเร็จ',
  failed: 'ล้มเหลว',
  cancelled: 'ยกเลิกแล้ว',
}
const run = () => job.start(ds.datasetId, ds.datasetVersion)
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
        <div v-if="job.error" role="alert" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-red-700">
          <p><span v-if="job.error.code" class="font-mono">{{ job.error.code }}: </span>{{ job.error.message }}</p>
          <pre v-if="job.error.details" class="mt-1 overflow-x-auto text-xs">{{ JSON.stringify(job.error.details, null, 2) }}</pre>
        </div>

        <div class="mt-4 flex flex-wrap gap-3">
          <button v-if="!busy" class="flex items-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600" @click="run">
            <component :is="job.status === 'idle' ? Play : RotateCcw" class="size-4" />
            {{ job.status === 'idle' ? 'เริ่มจัดตาราง' : 'เริ่มใหม่' }}
          </button>
          <button v-else class="flex items-center gap-2 rounded-lg border border-red-300 px-4 py-2.5 font-semibold text-red-700 hover:bg-red-50" @click="job.cancel()">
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