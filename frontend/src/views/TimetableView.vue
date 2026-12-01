<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { Download } from '@lucide/vue'
import { toPng } from 'html-to-image'
import { isMock, listSchedules, saveSchedule } from '../lib/api'
import SavedList from '../components/SavedList.vue'
import SaveName from '../components/SaveName.vue'
import { DAY_TH, LUNCH, buildBlocks, cellsFor, periodTimes, subjectColors, visiblePeriods } from '../lib/timetable'
import { useJobStore } from '../stores/job'
import { useScheduleStore } from '../stores/schedule'

const sch = useScheduleStore()
const job = useJobStore()
const scheduleId = computed(() => job.scheduleId || (isMock ? 'mock-schedule' : ''))
watch(scheduleId, (id) => sch.load(id), { immediate: true })
const refreshKey = ref(0)
const loadSaved = async () => (await listSchedules()).schedules

const KINDS = [
  { id: 'group', label: 'กลุ่มเรียน' },
  { id: 'teacher', label: 'ครู' },
  { id: 'room', label: 'ห้อง' },
]
const kind = ref('group')
const entityId = ref('')
const mode = ref('color') // color | formal
const selected = ref(null)
const dlg = ref(null)
const wrap = ref(null)
const imageError = ref('')
const exporting = ref(false)

const nameMap = computed(() => ({
  group: sch.masters?.groups ?? {},
  teacher: sch.masters?.teachers ?? {},
  room: sch.masters?.rooms ?? {},
}))

const entities = computed(() => {
  const ids = new Set()
  for (const c of sch.cells) {
    if (kind.value === 'group') c.groupIds.forEach((g) => ids.add(g))
    else if (kind.value === 'teacher') ids.add(c.teacherId)
    else if (c.roomId) ids.add(c.roomId)
  }
  const names = nameMap.value[kind.value]
  return [...ids].sort().map((id) => ({ id, label: names[id] ? `${id} · ${names[id]}` : id }))
})
watch(
  entities,
  (list) => {
    if (!list.some((e) => e.id === entityId.value)) entityId.value = list[0]?.id ?? ''
  },
  { immediate: true },
)

const viewCells = computed(() => cellsFor(sch.cells, kind.value, entityId.value))
const periods = computed(() => visiblePeriods(viewCells.value))
const blocks = computed(() => buildBlocks(viewCells.value))
const times = computed(() => (sch.masters ? periodTimes(sch.masters) : {}))
const colors = computed(() => subjectColors(sch.rows))
const badge = computed(() => {
  const k = KINDS.find((x) => x.id === kind.value).label
  const e = entities.value.find((x) => x.id === entityId.value)
  return e ? `${k}: ${e.label}` : ''
})

const hhmm = (t) => String(t ?? '').slice(0, 5)
const col = (p) => periods.value.indexOf(p) + 2

function blockStyle(b) {
  const pos = { gridRow: b.day + 2, gridColumn: `${col(b.startPeriod)} / span ${b.span}` }
  if (mode.value === 'formal') return pos
  const c = colors.value[b.subjectId]
  return { ...pos, background: c.fill, color: c.text, borderColor: c.border }
}
function lines(b) {
  const m = sch.masters
  const teacher = m.teachers[b.teacherId] ?? b.teacherId
  const room = b.roomId ? `[${b.roomId}]` : ''
  if (kind.value === 'group') {
    const others = b.groupIds.filter((g) => g !== entityId.value)
    return [b.subjectId, teacher, room, others.length ? `ร่วมกับ ${others.join(', ')}` : '']
  }
  if (kind.value === 'teacher') return [b.subjectId, b.groupIds.join(', '), room]
  return [b.subjectId, b.groupIds.join(', '), teacher]
}

async function open(b) {
  selected.value = b
  await nextTick()
  dlg.value.showModal()
}
function onDialogClick(e) {
  if (e.target === dlg.value) dlg.value.close()
}

async function saveNamed(name) {
  const id = scheduleId.value
  await saveSchedule(id, name)
  refreshKey.value++
  return id
}

async function downloadImage() {
  if (!wrap.value || exporting.value) return
  exporting.value = true
  imageError.value = ''
  try {
    const filename = `timetable-${kind.value}-${entityId.value}-${mode.value}.png`
    const url = await toPng(wrap.value, { pixelRatio: 2, backgroundColor: '#ffffff' })
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.append(a)
    a.click()
    a.remove()
  } catch (e) {
    imageError.value = `สร้างรูปไม่สำเร็จ: ${e.message}`
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="workflow-page workflow-page-wide">
    <header class="workflow-heading">
      <h1>ตารางสอน</h1>
      <p>ดูตามกลุ่มเรียน ครู หรือห้อง แล้วเลือกแบบสีหรือแบบทางการ</p>
    </header>
    <p v-if="isMock" class="rounded-xl bg-amber-50 px-4 py-2 text-amber-700" role="status">
      โหมดจำลอง: ตารางนี้เป็นข้อมูลตัวอย่าง ไม่ใช่ผลจากตัวแก้ปัญหาจริง
    </p>

    <section v-if="!scheduleId" class="workflow-panel">
      <p class="mt-2 text-slate-600">ยังไม่มีตารางสอน กรุณาจัดตารางสอนก่อน</p>
      <RouterLink to="/generate" class="mt-4 inline-block rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600">
        ไปหน้าจัดตารางสอน
      </RouterLink>
      <SavedList v-if="!isMock" class="mt-4" title="ตารางสอนที่บันทึกไว้" :load="loadSaved" :open="job.open" />
    </section>

    <template v-else>
      <section class="workflow-panel">
          <p v-if="sch.loading" class="mt-2 text-slate-600">กำลังโหลดตาราง…</p>
        <p v-if="sch.error" role="alert" class="mt-2 rounded-lg bg-red-50 px-3 py-2 text-red-700">{{ sch.error }}</p>

        <div v-if="sch.masters" class="mt-4 flex flex-wrap items-end gap-3">
          <div class="flex flex-wrap gap-1" role="group" aria-label="ดูตาม">
            <button v-for="k in KINDS" :key="k.id" :aria-pressed="kind === k.id"
              class="rounded-lg px-3 py-2 text-sm font-semibold"
              :class="kind === k.id ? 'bg-primary-700 text-white' : 'bg-slate-100 hover:bg-primary-50'"
              @click="kind = k.id">{{ k.label }}</button>
          </div>
          <label class="min-w-0 basis-full text-sm sm:basis-auto sm:flex-1">
            <span class="sr-only">เลือก{{ KINDS.find((k) => k.id === kind).label }}</span>
            <select v-model="entityId" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option v-for="e in entities" :key="e.id" :value="e.id">{{ e.label }}</option>
            </select>
          </label>
          <div class="flex gap-1" role="group" aria-label="รูปแบบ">
            <button class="rounded-lg px-3 py-2 text-sm font-semibold" :aria-pressed="mode === 'color'"
              :class="mode === 'color' ? 'bg-primary-700 text-white' : 'bg-slate-100 hover:bg-primary-50'" @click="mode = 'color'">สี</button>
            <button class="rounded-lg px-3 py-2 text-sm font-semibold" :aria-pressed="mode === 'formal'"
              :class="mode === 'formal' ? 'bg-primary-700 text-white' : 'bg-slate-100 hover:bg-primary-50'" @click="mode = 'formal'">ทางการ</button>
          </div>
          <button class="flex items-center gap-2 rounded-lg border border-primary-700 px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50"
            :disabled="!entityId || exporting" @click="downloadImage">
            <Download class="size-4" aria-hidden="true" /> {{ exporting ? 'กำลังสร้างรูป…' : 'ดาวน์โหลดรูป' }}
          </button>
        </div>
        <p v-if="imageError" role="alert" class="mt-2 text-red-700">{{ imageError }}</p>
        <details v-if="sch.masters" class="mt-4 border-t border-slate-200 pt-4">
          <summary class="mb-3 cursor-pointer font-semibold text-primary-900">บันทึกหรือเปิดตารางสอน</summary>
          <SaveName label="ชื่อตารางสอน" :save="saveNamed" :current-id="scheduleId" />
          <SavedList v-if="!isMock" class="mt-3" title="ตารางสอนที่บันทึกไว้" :load="loadSaved" :open="job.open"
            :refresh-key="refreshKey" />
        </details>
      </section>

      <section v-if="sch.masters && entityId" class="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <p class="mb-3 break-words px-2 text-sm font-semibold text-primary-900">{{ badge }}</p>
        <div ref="wrap" class="min-w-[56rem] bg-white p-2" :class="mode === 'formal' ? 'font-formal text-black' : ''">
          <div class="grid gap-px" :style="{ gridTemplateColumns: `5.5rem repeat(${periods.length}, minmax(0, 1fr))` }">
            <div class="flex items-center px-2 py-1 text-sm font-semibold"
              :class="mode === 'formal' ? 'border border-black' : 'rounded bg-slate-100'"
              :style="{ gridRow: 1, gridColumn: 1 }">วันที่</div>
            <div v-for="p in periods" :key="p" class="px-1 py-1 text-center text-xs font-semibold"
              :class="mode === 'formal' ? 'border border-black' : 'rounded bg-slate-100'"
              :style="{ gridRow: 1, gridColumn: col(p) }">
              <template v-if="LUNCH.includes(p)">พักกลางวัน</template>
              <template v-else>
                {{ p }}
                <span class="block font-normal text-slate-500" :class="mode === 'formal' ? '!text-black' : ''">
                  {{ hhmm(times[p]?.start) }}–{{ hhmm(times[p]?.end) }}
                </span>
              </template>
            </div>

            <template v-for="(d, di) in DAY_TH" :key="d">
              <div class="flex items-center px-2 py-2 text-sm font-semibold"
                :class="mode === 'formal' ? 'border border-black' : 'rounded bg-slate-100'"
                :style="{ gridRow: di + 2, gridColumn: 1 }">{{ d }}</div>
              <div v-for="p in periods" :key="`${d}-${p}`" class="min-h-20"
                :class="[mode === 'formal' ? 'border border-black' : 'rounded border border-slate-100', LUNCH.includes(p) ? 'bg-slate-200' : 'bg-white']"
                :style="{ gridRow: di + 2, gridColumn: col(p) }"></div>
            </template>

            <button v-for="(b, i) in blocks" :key="i"
              class="z-10 flex flex-col justify-center gap-0.5 overflow-hidden px-1.5 py-1 text-center text-xs leading-tight"
              :class="mode === 'formal' ? 'border border-black bg-white' : 'rounded-lg border-2'"
              :style="blockStyle(b)" @click="open(b)">
              <template v-for="(l, li) in lines(b).filter(Boolean)" :key="li">
                <span :class="li === 0 ? 'font-bold' : ''" class="break-words">{{ l }}</span>
              </template>
            </button>
          </div>
        </div>
      </section>
    </template>

    <dialog ref="dlg" aria-labelledby="timetable-lesson-title" class="m-auto w-[min(92vw,28rem)] rounded-2xl p-0 shadow-xl backdrop:bg-black/40" @click="onDialogClick" @close="selected = null">
      <div v-if="selected" class="space-y-3 p-5">
        <h2 id="timetable-lesson-title" class="text-xl font-bold">{{ selected.subjectId }}</h2>
        <p class="text-slate-700">{{ sch.masters.subjects[selected.subjectId] }}</p>
        <dl class="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-1 text-sm">
          <dt class="text-slate-500">กลุ่มเรียน</dt>
          <dd>{{ selected.groupIds.map((g) => `${g} ${sch.masters.groups[g] ?? ''}`.trim()).join(', ') }}</dd>
          <dt class="text-slate-500">ครู</dt>
          <dd>{{ sch.masters.teachers[selected.teacherId] ?? selected.teacherId }}</dd>
          <dt class="text-slate-500">ห้อง</dt>
          <dd>{{ selected.roomId ? `${selected.roomId} ${sch.masters.rooms[selected.roomId] ?? ''}` : 'ไม่ใช้ห้อง' }}</dd>
          <dt class="text-slate-500">วัน</dt>
          <dd>{{ DAY_TH[selected.day] }}</dd>
          <dt class="text-slate-500">เวลา</dt>
          <dd>{{ hhmm(selected.start) }}–{{ hhmm(selected.end) }}</dd>
          <dt class="text-slate-500">จำนวนคาบ</dt>
          <dd>{{ selected.span }} คาบ (คาบ {{ selected.startPeriod }}{{ selected.span > 1 ? `–${selected.endPeriod}` : '' }})</dd>
        </dl>
        <button autofocus class="rounded-lg bg-primary-700 px-4 py-2 font-semibold text-white hover:bg-primary-600" @click="dlg.close()">ปิด</button>
      </div>
    </dialog>
  </div>
</template>