<script setup>
import { locale } from '../lib/preferences'
import { useRoute, useRouter } from 'vue-router'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  Download,
  CircleAlert,
  CalendarDays,
  Users,
  DoorOpen,
  GraduationCap,
  BookOpen,
  Clock3,
  Palette,
  FileText,
  ChevronRight,
  RefreshCw,
  X,
} from '@lucide/vue'
import { toPng } from 'html-to-image'
import { editSchedule, getAvailableSlots, isMock, listSchedules, saveSchedule } from '../lib/api'
import SavedList from '../components/SavedList.vue'
import SaveName from '../components/SaveName.vue'
import { DAY_TH, LUNCH, mergeChoices, dayIndex, buildBlocks, cellsFor, isMeetingTeacher, matchesTimetableRule, periodTimes, subjectColors, TIMETABLE_PERIODS } from '../lib/timetable'
import { RULES, useJobStore } from '../stores/job'
import { useScheduleStore } from '../stores/schedule'

const sch = useScheduleStore()
const job = useJobStore()
const route = useRoute()
const router = useRouter()
if (typeof route.query.scheduleId === 'string' && route.query.scheduleId) job.open(route.query.scheduleId)
const scheduleId = computed(() => job.scheduleId || (isMock ? 'mock-schedule' : ''))
watch(scheduleId, (id) => {
  sch.load(id)
  if (id && !isMock && route.query.scheduleId !== id) {
    router.replace({ query: { ...route.query, scheduleId: id } })
  }
}, { immediate: true })

const refreshKey = ref(0)
const loadSaved = async () => (await listSchedules()).schedules

const KINDS = [
  { id: 'group', label: 'กลุ่มเรียน', icon: GraduationCap },
  { id: 'teacher', label: 'ครูผู้สอน', icon: Users },
  { id: 'room', label: 'ห้องเรียน', icon: DoorOpen },
]
const kind = ref('group')
const entityId = ref('')
const mode = ref('color')
const selected = ref(null)
const dlg = ref(null)
const wrap = ref(null)
const imageError = ref('')
const exporting = ref(false)

const meetingRule = 'teacher.leader_meeting'
const selectedRules = ref([])
const availableRules = computed(() => RULES.filter((rule) => sch.appliedRules[rule.id] === true))
const teachersById = computed(() => new Map((sch.tables?.teacher ?? []).map((row) => [String(row.teacher_id), row])))
const subjectsById = computed(() => new Map((sch.tables?.subject ?? []).map((row) => [String(row.subject_id), row])))
const roomsById = computed(() => new Map((sch.tables?.room ?? []).map((row) => [String(row.room_id), row])))
watch(scheduleId, () => { selectedRules.value = [] })

const meetingSelected = computed(() => selectedRules.value.includes(meetingRule))
const showMeeting = computed(() => meetingSelected.value && kind.value === 'teacher'
  && isMeetingTeacher(teachersById.value.get(entityId.value)))
const showMeetingHint = computed(() => meetingSelected.value && !showMeeting.value)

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
  if (kind.value === 'teacher' && sch.appliedRules[meetingRule] === true) {
    for (const [id, teacher] of teachersById.value) if (isMeetingTeacher(teacher)) ids.add(id)
  }
  const names = nameMap.value[kind.value]
  return [...ids].sort().map((id) => {
    const name = names[id]?.trim()
    return { id, label: name && kind.value !== 'room' ? `${id} · ${name}` : name || id }
  })
})

watch(
  entities,
  (list) => {
    if (!list.some((e) => e.id === entityId.value)) entityId.value = list[0]?.id ?? ''
  },
  { immediate: true },
)

const entityCells = computed(() => cellsFor(sch.cells, kind.value, entityId.value))
const viewCells = computed(() => {
  const cells = entityCells.value
  if (!selectedRules.value.length) return cells
  return cells.filter((cell) => selectedRules.value.some((rule) =>
    matchesTimetableRule(cell, rule, subjectsById.value, roomsById.value),
  ))
})
const periods = TIMETABLE_PERIODS
const blocks = computed(() => buildBlocks(viewCells.value))
const editing = ref(false)
const movingBlock = ref(null)
const destinations = ref([])
const moveMessage = ref('')
const savingMove = ref(false)
const activeEvent = computed(() => sch.events.find(item => item.block_id === movingBlock.value))
const editTool = ref('move')
const blockedSlots = ref([])
const inspected = ref(null)
const editError = ref(false)
const dragging = ref(false)
const reasons = {
  group: 'กลุ่มเรียนมีวิชาอื่นในช่วงนี้',
  teacher: 'ครูมีคาบสอนอื่นในช่วงนี้',
  meeting: 'ครูติดประชุมหัวหน้า',
  activity: 'กิจกรรมต้องอยู่วันพุธ คาบ 8–9',
  daily: 'กลุ่มจะเรียนเกิน 10 คาบในวันนี้',
  duration: 'คาบต่อเนื่องเหลือไม่พอสำหรับทั้งบล็อก',
  room: 'ไม่มีห้องที่ใช้ได้ตลอดช่วงนี้',
  adjacentRoom: 'คาบที่ติดกันของวิชานี้ต้องใช้ห้องเดียวกัน แต่ไม่มีห้องที่ตรงเงื่อนไขตลอดช่วง',
  currentRoom: 'ห้องที่กำลังดูไม่ว่างตลอดช่วงนี้',
  missing: 'ไม่มีช่วงเวลานี้ในไฟล์คาบเรียน',
  unavailable: 'ระบบไม่เสนอช่วงเวลานี้สำหรับบล็อกที่เลือก',
}
function inspectSlot(slot) {
  inspected.value = slot
  hoverTarget.value = null
}
const conflictDialog = ref(null)
const conflictSlot = ref(null)
function conflictLessons(slot) {
  const detail = slot?.detail
  const source = activeEvent.value
  if (!source || !detail?.timeslot_ids?.length) return []
  const requested = new Set(detail.timeslot_ids.map(String))
  return sch.events.flatMap(event => {
    if (event.block_id === source.block_id) return []
    const matches = detail.reason === 'teacher' ? event.teacher_id === source.teacher_id
      : detail.reason === 'group' ? event.group_ids.some(id => source.group_ids.includes(id))
      : detail.room_ids?.includes(event.room_id)
    if (!matches) return []
    const slots = event.timeslot_ids.filter(id => requested.has(String(id)))
    if (!slots.length) return []
    const m = sch.masters
    return [{
      id: event.block_id,
      teacher: m.teachers[event.teacher_id] || event.teacher_id,
      subject: [event.subject_id, m.subjects[event.subject_id]].filter(Boolean).join(' · '),
      groups: event.group_ids.map(id => m.groups[id] ? id + ' · ' + m.groups[id] : id).join(', '),
      room: m.rooms[event.room_id] || event.room_id,
      periods: slots.map(id => m.timeslots[id]?.period ?? id).join(', '),
    }]
  })
}
const hoverLessons = computed(() => conflictLessons(inspected.value))
const dialogLessons = computed(() => conflictLessons(conflictSlot.value))
function showConflict(slot) {
  inspectSlot(slot)
  conflictSlot.value = slot
  conflictDialog.value?.showModal()
}
const cutAt = ref(1)
const mergeOptions = computed(() => mergeChoices(sch.events, activeEvent.value))
const mergeIndex = ref(0)
const hoverTarget = ref(null)
const previewRuns = computed(() => {
  const runs = []
  for (const value of hoverTarget.value?.periods ?? []) {
    const period = Number(value)
    const last = runs.at(-1)
    if (last && last.end + 1 === period) last.end = period
    else runs.push({ start: period, end: period })
  }
  return runs
})
let slotRequest
function slotsFor(blockId) {
  const id = scheduleId.value
  if (slotRequest?.id === id && slotRequest.blockId === blockId && slotRequest.events === sch.events) return slotRequest.promise
  const promise = getAvailableSlots(id, blockId)
  slotRequest = { id, blockId, events: sch.events, promise }
  promise.catch(() => { if (slotRequest?.promise === promise) slotRequest = null })
  return promise
}
let gesture
let dragCard
let suppressClick = false
function clearDragCard() {
  gesture = null
  dragging.value = false
  dragCard?.remove()
  dragCard = null
  hoverTarget.value = null
  window.removeEventListener('pointerup', releaseLesson)
  window.removeEventListener('pointercancel', clearDragCard)
  window.removeEventListener('blur', clearDragCard)
  window.removeEventListener('pointermove', followPointer)
}
function targetAt(event) {
  const hit = document.elementFromPoint(event.clientX, event.clientY)
  if (!wrap.value?.contains(hit)) return null
  const start = hit.closest('[data-move-start]')
  if (start) return destinations.value.find(item => String(item.timeslot_ids[0]) === start.dataset.moveStart)
  if (hit.closest('[data-move-preview]')) return hoverTarget.value
  const blocked = hit.closest('[data-blocked-slot]')
  inspected.value = blockedSlots.value.find(slot => slot.key === blocked?.dataset.blockedSlot)
  return null
}
function followPointer(event) {
  if (gesture?.id !== event.pointerId) return
  if (!dragging.value) {
    if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 6) return
    editing.value = true
    editTool.value = 'move'
    dragging.value = true
    selectMove(gesture.block)
    document.body.append(dragCard)
  }
  dragCard.style.left = `${event.clientX - 14}px`
  dragCard.style.top = `${event.clientY - 14}px`
  inspected.value = null
  hoverTarget.value = targetAt(event)
}
function releaseLesson(event) {
  if (gesture?.id !== event.pointerId) return
  const target = dragging.value && targetAt(event)
  suppressClick = dragging.value
  clearDragCard()
  if (target) placeMove(target)
}
function lessonClick(block) {
  if (suppressClick) return
  if (editing.value) selectMove(block)
  else open(block)
}
function holdLesson(block, event) {
  suppressClick = false
  if (isMock || !block.blockId || savingMove.value || !event.isPrimary || event.button !== 0 ||
      (event.pointerType !== 'mouse' && !editing.value)) return
  clearDragCard()
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, block }
  event.currentTarget.setPointerCapture(event.pointerId)
  slotsFor(block.blockId)
  const source = event.currentTarget
  const style = getComputedStyle(source)
  dragCard = document.createElement('div')
  dragCard.className = 'held-lesson'
  dragCard.setAttribute('aria-hidden', 'true')
  dragCard.textContent = [block.subjectId, subjectName(block.subjectId)].filter(Boolean).join(' · ')
  dragCard.style.backgroundColor = style.backgroundColor
  dragCard.style.color = style.color
  dragCard.style.borderColor = style.borderColor
  window.addEventListener('pointermove', followPointer)
  window.addEventListener('pointerup', releaseLesson)
  window.addEventListener('pointercancel', clearDragCard)
  window.addEventListener('blur', clearDragCard)
}
let selectionVersion = 0
function resetMove() {
  editError.value = false
  inspected.value = null
  blockedSlots.value = []
  editTool.value = 'move'
  hoverTarget.value = null
  mergeIndex.value = 0
  cutAt.value = 1
  selectionVersion++
  destinations.value = []
  movingBlock.value = null
  moveMessage.value = ''
}
function toggleEditing() {
  resetMove()
  editing.value = !editing.value
}
watch([scheduleId, kind, entityId, selectedRules], resetMove)
onBeforeUnmount(() => { resetMove(); clearDragCard() })

async function selectMove(block) {
  if (!editing.value || savingMove.value || !block.blockId || sch.scheduleId !== scheduleId.value) return
  if (movingBlock.value === block.blockId && destinations.value.length) return
  resetMove()
  const version = selectionVersion
  movingBlock.value = block.blockId
  cutAt.value = Math.max(1, (activeEvent.value?.timeslot_ids.length ?? 1) - 1)
  moveMessage.value = 'กำลังค้นหาช่องว่าง…'
  try {
    const { options, blocked = [] } = await slotsFor(block.blockId)
    if (version !== selectionVersion || savingMove.value) return
    const occupied = new Set(entityCells.value.map(cell => cell.day + '-' + cell.period))
    const isEmptyStart = (day, period) => !LUNCH.includes(period) && !occupied.has(day + '-' + period)
    const bySlot = new Map(blocked.map(item => [String(item.timeslot_id), item]))
    destinations.value = options.flatMap(option => {
      if (!option.timeslot_ids?.length || !option.availableRooms?.length) return []
      const keepRoom = option.availableRooms.includes(block.roomId)
      if (kind.value === 'room' && !keepRoom) {
        bySlot.set(String(option.timeslot_ids[0]), { reason: 'currentRoom', timeslot_ids: option.timeslot_ids, room_ids: [block.roomId] })
        return []
      }
      const room = keepRoom ? block.roomId : option.availableRooms[0]
      const day = dayIndex(sch.masters.timeslots[option.timeslot_ids[0]]?.day ?? option.day)
      if (day < 0 || !isEmptyStart(day, Number(option.periods[0]))) return []
      return [{ ...option, day, room, roomChanged: !keepRoom }]
    })
    const slotIds = new Map(Object.entries(sch.masters.timeslots).map(([id, ts]) => [dayIndex(ts.day) + '-' + Number(ts.period), id]))
    const allowed = new Set(destinations.value.map(item => String(item.timeslot_ids[0])))
    blockedSlots.value = DAY_TH.flatMap((_, day) => periods.flatMap(period => {
      const key = day + '-' + period
      const id = slotIds.get(key)
      if (!isEmptyStart(day, period) || allowed.has(id)) return []
      const detail = bySlot.get(id)
      const reason = !id ? 'missing' : detail?.reason || 'unavailable'
      return [{ key, day, period, detail, reason: reasons[reason] || reasons.unavailable }]
    }))
    moveMessage.value = destinations.value.length ? 'วางหรือแตะช่องสีเขียวเพื่อย้ายทั้งบล็อก' : 'ไม่พบช่วงเวลาว่างสำหรับคาบนี้'
  } catch (error) {
    if (version === selectionVersion) moveMessage.value = error.message
  }
}

async function placeMove(target) {
  if (savingMove.value || !destinations.value.includes(target) || !movingBlock.value) return
  await saveEdit({ action: 'move', blockId: movingBlock.value, timeslotIds: target.timeslot_ids, roomId: target.room })
}

async function splitBlock() {
  const length = activeEvent.value?.timeslot_ids?.length ?? 0
  if (savingMove.value || !Number.isInteger(cutAt.value) || cutAt.value < 1 || cutAt.value >= length) return
  await saveEdit({ action: 'split', blockId: movingBlock.value, cutAt: cutAt.value })
}

async function saveEdit(payload) {
  if (savingMove.value) return
  const id = scheduleId.value
  const version = selectionVersion
  editError.value = false
  savingMove.value = true
  moveMessage.value = 'กำลังตรวจสอบและบันทึก…'
  try {
    const result = await editSchedule(id, { ...payload, requireValid: true })
    sch.applyEdit(result)
    if (version === selectionVersion) {
      resetMove()
      moveMessage.value = payload.action === 'merge' ? 'รวมคาบแล้ว' : payload.action === 'split' ? 'แบ่งบล็อกแล้ว เลือกส่วนที่ต้องการย้าย' : 'บันทึกตำแหน่งใหม่แล้ว'
    }
  } catch (error) {
    if (version === selectionVersion) {
      editError.value = true
      moveMessage.value = error.message
      if (payload.action === 'move' && error.code === 'INVALID_SCHEDULE_EDIT') {
        const rejected = destinations.value.find(item => item.timeslot_ids === payload.timeslotIds)
        if (rejected) {
          const period = Number(rejected.periods[0])
          const slot = { day: rejected.day, period, key: rejected.day + '-' + period, reason: error.message }
          blockedSlots.value.push(slot)
          destinations.value = destinations.value.filter(item => item !== rejected)
          inspectSlot(slot)
          slotRequest = null
        }
      }
    }
  } finally {
    hoverTarget.value = null
    savingMove.value = false
  }
}

const times = computed(() => (sch.masters ? periodTimes(sch.masters) : {}))
const colors = computed(() => subjectColors(sch.rows))
const badge = computed(() => {
  const k = KINDS.find((x) => x.id === kind.value).label
  const e = entities.value.find((x) => x.id === entityId.value)
  return e ? `${k}: ${e.label}` : ''
})
const subjectCount = computed(() => new Set(viewCells.value.map((c) => c.subjectId)).size)
const dayCount = computed(() => new Set(viewCells.value.map((c) => c.day).filter((d) => d >= 0)).size)
const lateNotice = computed(() => {
  if (kind.value !== 'group') return ''
  const notice = sch.latePeriodNotices.find((item) => String(item.group_id) === entityId.value)
  if (!notice || locale.value === 'th') return notice?.message ?? ''
  const group = notice.group_name && notice.group_name !== notice.group_id
    ? `${notice.group_id} (${notice.group_name})`
    : notice.group_id
  if (locale.value === 'zh-CN') {
    const periods = [[11, notice.p11Count], [12, notice.p12Count]]
      .filter(([, count]) => count > 0).map(([period, count]) => `第${period}节 × ${count}`).join('、')
    const reason = notice.reasonCode === 'EXCEEDS_P10_WEEKLY_CAPACITY'
      ? `该班每周有 ${notice.totalPeriods} 节课，超出扣除午休后前十节的可用课时。`
      : notice.reasonCode === 'AVOID_CONFLICT_OR_CONTIGUOUS_BLOCK'
        ? '这样安排可避免教师或教室冲突，并保持连续授课。' : ''
    return `班级 ${group} 使用了较晚的时段${periods ? '（' + periods + '）' : ''}。${reason}`
  }
  const usage = [
    notice.p11Count > 0 ? `Period 11 × ${notice.p11Count}` : '',
    notice.p12Count > 0 ? `Period 12 × ${notice.p12Count}` : '',
  ].filter(Boolean).join(', ')
  const reason = notice.reasonCode === 'EXCEEDS_P10_WEEKLY_CAPACITY'
    ? `Its ${notice.totalPeriods} weekly teaching periods exceed the capacity of periods 1–10 after excluding lunch.`
    : notice.reasonCode === 'AVOID_CONFLICT_OR_CONTIGUOUS_BLOCK'
      ? 'The scheduler used later periods to avoid teacher or room conflicts and keep teaching blocks together.'
      : ''
  return [`Group ${group} uses later periods${usage ? ` (${usage})` : ''}.`, reason].filter(Boolean).join(' ')
})
const analyticsCards = computed(() => {
  const data = sch.analytics
  if (!data) return []
  const pct = (value) => Number.isFinite(value) ? `${value}%` : null
  const teacher = data.teacherLoad
  const gaps = data.groupGaps
  return [
    { label: 'คาบที่จัดได้ภายในคาบ 1–10', value: pct(data.withinP10Percent) },
    { label: 'คาบ 11 / คาบ 12', value: Number.isFinite(data.p11Rows) && Number.isFinite(data.p12Rows) ? `${data.p11Rows} / ${data.p12Rows}` : null },
    { label: 'การใช้ห้อง', value: pct(data.roomUtilizationPercent) },
    { label: 'ภาระสอนเฉลี่ยต่อครู', value: teacher?.avgPeriods,
      detail: teacher && `ครู ${teacher.activeTeachers} คน · ต่ำสุด ${teacher.minPeriods} · สูงสุด ${teacher.maxPeriods} คาบ${teacher.busiestTeacherName ? ` (${teacher.busiestTeacherName})` : ''}` },
    { label: 'คาบว่างระหว่างเรียนรวม', value: gaps?.totalInternalGaps,
      detail: Number.isFinite(gaps?.avgGapsPerGroup) ? `เฉลี่ย ${gaps.avgGapsPerGroup} คาบต่อกลุ่ม` : '' },
  ].filter(({ value }) => value != null)
})
const currentKind = computed(() => KINDS.find((x) => x.id === kind.value))

const hhmm = (t) => String(t ?? '').slice(0, 5)
const col = (p) => periods.indexOf(p) + 2

function blockStyle(b) {
  const pos = { gridRow: b.day + 2, gridColumn: `${col(b.startPeriod)} / span ${b.span}` }
  if (mode.value === 'formal') return pos
  const c = colors.value[b.subjectId]
  return { ...pos, '--lesson-fill': c?.fill ?? '#f1f5f9', '--lesson-text': c?.text ?? '#0f172a', '--lesson-border': c?.border ?? '#cbd5e1' }
}

function subjectName(subjectId) {
  return sch.masters?.subjects?.[subjectId]?.trim()
    || (subjectId === 'HOMEROOM' ? 'กิจกรรมโฮมรูม' : '')
}

function lines(b) {
  const m = sch.masters
  const teacher = m.teachers[b.teacherId] ?? b.teacherId
  const room = b.roomId ? `[${m.rooms[b.roomId]?.trim() || b.roomId}]` : ''
  if (kind.value === 'group') {
    const others = b.groupIds.filter((g) => g !== entityId.value)
    return [teacher, room, others.length ? `ร่วมกับ ${others.join(', ')}` : '']
  }
  if (kind.value === 'teacher') return [b.groupIds.join(', '), room]
  return [b.groupIds.join(', '), teacher]
}

async function open(b) {
  selected.value = b
  await nextTick()
  dlg.value?.showModal()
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
  const capture = wrap.value.cloneNode(true)
  capture.querySelectorAll('.move-target').forEach(node => node.remove())
  capture.querySelectorAll('.ring-2').forEach(node => node.classList.remove('ring-2'))
  capture.classList.add('schedule-image-capture')
  capture.setAttribute('aria-hidden', 'true')
  capture.inert = true
  Object.assign(capture.style, {
    position: 'fixed',
    left: '-100000px',
    top: '0',
    width: `${wrap.value.offsetWidth}px`,
  })
  try {
    document.body.append(capture)
    const filename = `timetable-${kind.value}-${entityId.value}-${mode.value}.png`
    const url = await toPng(capture, { pixelRatio: 2, backgroundColor: '#ffffff', style: { position: 'static', left: 'auto', top: 'auto' } })
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.append(a)
    a.click()
    a.remove()
  } catch (e) {
    imageError.value = `สร้างรูปไม่สำเร็จ: ${e.message}`
  } finally {
    capture.remove()
    exporting.value = false
  }
}
</script>

<template>
  <main class="min-w-0 max-w-full workflow-page workflow-page-wide space-y-5">
    <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">ตารางสอน</h1>
        <p class="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
          ดูตารางตามกลุ่มเรียน ครูผู้สอน หรือห้องเรียน พร้อมดาวน์โหลดและบันทึกตารางไว้ใช้งานภายหลัง
        </p>
      </div>
      <span v-if="scheduleId" class="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
        <span class="size-2 rounded-full bg-emerald-500"></span>
        มีตารางสอนแล้ว
      </span>
    </header>

    <section v-if="isMock" class="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="status">
      <CircleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div>
        <p class="font-semibold">โหมดจำลอง</p>
        <p class="mt-1 text-amber-800">ตารางนี้เป็นข้อมูลตัวอย่าง ไม่ใช่ผลจากตัวแก้ปัญหาจริง</p>
      </div>
    </section>

    <section v-if="!scheduleId" class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
      <div class="mx-auto max-w-xl py-4 text-center">
        <div class="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-50 text-primary-700">
          <CalendarDays class="size-7" aria-hidden="true" />
        </div>
        <h2 class="mt-4 text-xl font-bold text-slate-900">ยังไม่มีตารางสอน</h2>
        <p class="mt-2 text-sm leading-6 text-slate-500">เริ่มจัดตารางสอนก่อน หรือเลือกเปิดตารางที่เคยบันทึกไว้ด้านล่าง</p>
        <RouterLink to="/generate" class="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-800">
          ไปหน้าจัดตารางสอน <ChevronRight class="size-4" aria-hidden="true" />
        </RouterLink>
      </div>
      <div v-if="!isMock" class="mt-7 border-t border-slate-100 pt-6">
        <div class="mb-4">
          <h3 class="font-bold text-slate-900">ตารางสอนที่บันทึกไว้</h3>
          <p class="mt-1 text-sm text-slate-500">เลือกตารางเดิมเพื่อกลับมาเปิดดูได้</p>
        </div>
        <SavedList title="เลือกตารางสอน" :load="loadSaved" :open="job.open" />
      </div>
    </section>

    <template v-else>
      <section class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div v-if="sch.loading" class="flex items-center gap-3 py-6 text-sm text-slate-500" aria-live="polite">
          <RefreshCw class="size-5 animate-spin" aria-hidden="true" />
          กำลังโหลดข้อมูลตารางสอน…
        </div>

        <div v-else-if="sch.error" class="rounded-xl border border-red-200 bg-red-50 p-4" role="alert">
          <p class="font-semibold text-red-800">โหลดตารางสอนไม่สำเร็จ</p>
          <p class="mt-1 text-sm text-red-700">{{ sch.error }}</p>
          <button type="button" class="mt-3 inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100" @click="sch.load(scheduleId)">
            <RefreshCw class="size-4" aria-hidden="true" /> ลองโหลดอีกครั้ง
          </button>
        </div>

        <template v-else-if="sch.masters">
          <div class="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p class="text-xs font-bold uppercase tracking-wider text-primary-700">เลือกมุมมองตาราง</p>
              <h2 class="mt-1 text-lg font-bold text-slate-900">ต้องการดูตารางของใคร?</h2>
              <p class="mt-1 text-sm text-slate-500">เลือกประเภทและชื่อที่ต้องการ ระบบจะแสดงตารางให้ทันที</p>
            </div>

            <div class="flex flex-wrap gap-2" role="group" aria-label="ดูตารางตามประเภท">
              <button v-for="k in KINDS" :key="k.id" type="button" :aria-pressed="kind === k.id"
                class="inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition"
                :class="kind === k.id ? 'border-primary-700 bg-primary-700 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-primary-300 hover:bg-primary-50'"
                @click="kind = k.id">
                <component :is="k.icon" class="size-4" aria-hidden="true" />
                {{ k.label }}
              </button>
            </div>
          </div>

          <div class="mt-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
            <label class="block min-w-0 text-sm font-semibold text-slate-700">
              เลือก{{ currentKind.label }}
              <select v-model="entityId" class="mt-1.5 min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-100">
                <option v-for="e in entities" data-no-translate :key="e.id" :value="e.id">{{ e.label }}</option>
              </select>
            </label>

            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex rounded-xl bg-slate-100 p-1" role="group" aria-label="รูปแบบตาราง">
                <button type="button" class="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition"
                  :aria-pressed="mode === 'color'"
                  :class="mode === 'color' ? 'bg-white text-primary-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
                  @click="mode = 'color'">
                  <Palette class="size-4" aria-hidden="true" /> แบบสี
                </button>
                <button type="button" class="inline-flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition"
                  :aria-pressed="mode === 'formal'"
                  :class="mode === 'formal' ? 'bg-white text-primary-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'"
                  @click="mode = 'formal'">
                  <FileText class="size-4" aria-hidden="true" /> ทางการ
                </button>
              </div>
              <button type="button" class="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-primary-800 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="!entityId || exporting || !sch.masters" @click="downloadImage">
                <Download class="size-4" aria-hidden="true" />
                {{ exporting ? 'กำลังสร้างรูป…' : 'ดาวน์โหลดรูป' }}
              </button>
            </div>
          </div>

          <div class="mt-5 grid grid-cols-3 gap-2 sm:gap-3">
            <div class="rounded-xl bg-slate-50 p-3 sm:p-4">
              <div class="flex items-center gap-2 text-slate-500">
                <BookOpen class="size-4" aria-hidden="true" />
                <span class="text-xs font-medium sm:text-sm">รายการเรียน</span>
              </div>
              <p class="mt-2 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">{{ viewCells.length }}</p>
            </div>
            <div class="rounded-xl bg-slate-50 p-3 sm:p-4">
              <div class="flex items-center gap-2 text-slate-500">
                <Clock3 class="size-4" aria-hidden="true" />
                <span class="text-xs font-medium sm:text-sm">ช่วงเวลา</span>
              </div>
              <p class="mt-2 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">{{ blocks.length }}</p>
            </div>
            <div class="rounded-xl bg-slate-50 p-3 sm:p-4">
              <div class="flex items-center gap-2 text-slate-500">
                <CalendarDays class="size-4" aria-hidden="true" />
                <span class="text-xs font-medium sm:text-sm">วันที่มีเรียน</span>
              </div>
              <p class="mt-2 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">{{ dayCount }} <span class="text-xs font-medium text-slate-500">วัน</span></p>
            </div>
          </div>

          <div class="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div class="min-w-0">
              <p class="text-xs font-medium text-slate-500">กำลังแสดงตารางของ</p>
              <p class="mt-0.5 break-words font-bold text-primary-900">{{ badge }}</p>
            </div>
            <p class="text-xs text-slate-400">เลือกช่องเรียนเพื่อดูรายละเอียดวิชา ครู ห้อง และเวลา</p>
          </div>
        </template>
      </section>

      <details v-if="analyticsCards.length" class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <summary class="cursor-pointer font-bold text-slate-900">สถิติของตารางทั้งหมด</summary>
        <dl class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div v-for="card in analyticsCards" :key="card.label" class="rounded-xl bg-slate-50 p-3">
            <dt class="text-sm text-slate-600">{{ card.label }}</dt>
            <dd class="text-xl font-bold tabular-nums text-slate-900">{{ card.value }}</dd>
            <dd v-if="card.detail" class="mt-1 break-words text-xs text-slate-600">{{ card.detail }}</dd>
          </div>
        </dl>
      </details>

      <p v-if="lateNotice" role="status" class="flex items-start gap-3 rounded-xl bg-red-800 px-4 py-3 text-sm font-medium leading-6 text-white">
        <CircleAlert class="mt-0.5 size-5 shrink-0" aria-hidden="true" />
        <span data-no-translate>{{ lateNotice }}</span>
      </p>

      <section v-if="sch.masters && entityId" class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div>
            <h2 class="font-bold text-slate-900">ตารางเรียนรายสัปดาห์</h2>
            <p class="mt-0.5 text-xs text-slate-500">{{ badge }} · {{ subjectCount }} วิชา</p>
          </div>
          <span class="rounded-lg bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-800">
            {{ mode === 'color' ? 'แยกสีตามวิชา' : 'รูปแบบขาวดำสำหรับพิมพ์' }}
          </span>
        </div>

        <div v-if="!isMock && !sch.loading && sch.events.some(item => item.block_id)" class="border-b border-slate-200 bg-slate-50 px-4 py-3 sm:px-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div v-if="editing" class="min-w-0">
              <strong>{{ activeEvent?.subject_id || 'เลือกคาบที่ต้องการแก้ไข' }}</strong>
              <span v-if="activeEvent" class="ml-2 text-sm text-slate-600" data-no-translate>{{ subjectName(activeEvent.subject_id) }}</span>
            </div>
            <button type="button" class="workflow-secondary" :disabled="savingMove" :aria-pressed="editing" @click="toggleEditing">
              {{ editing ? 'เสร็จสิ้น' : 'แก้ไขตารางสอน' }}
            </button>
          </div>
          <div v-if="editing && activeEvent" class="mt-3 flex flex-wrap gap-1" role="group" aria-label="แก้ไขตารางสอน">
            <button v-for="tool in [{ id: 'move', label: 'ย้ายคาบเรียน' }, { id: 'split', label: 'แบ่งบล็อก' }, { id: 'merge', label: 'รวมคาบ' }]" :key="tool.id"
              type="button" :aria-pressed="editTool === tool.id" :disabled="savingMove || (tool.id === 'split' && activeEvent.timeslot_ids.length < 2) || (tool.id === 'merge' && !mergeOptions.length)"
              class="min-h-10 rounded-lg px-4 text-sm font-semibold disabled:opacity-50" :class="editTool === tool.id ? 'bg-primary-700 text-white' : 'bg-white text-slate-700'"
              @click="editTool = tool.id; inspected = null; hoverTarget = null">{{ tool.label }}</button>
          </div>
          <div v-if="editing && editTool === 'split' && activeEvent?.timeslot_ids?.length > 1" class="mt-3 flex flex-wrap items-center gap-2">
            <label class="text-sm font-medium">
              <span>แบ่งบล็อกของ</span> <strong>{{ activeEvent.subject_id }}</strong>
              <select v-model.number="cutAt" :disabled="savingMove" class="ml-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-slate-900">
                <option v-for="n in activeEvent.timeslot_ids.length - 1" :key="n" :value="n">{{ n }} + {{ activeEvent.timeslot_ids.length - n }}</option>
              </select>
            </label>
            <button type="button" class="workflow-secondary" :disabled="savingMove" @click="splitBlock">แบ่งบล็อก</button>
          </div>
          <div v-if="editing && editTool === 'merge' && mergeOptions.length" class="mt-3 flex flex-wrap items-center gap-2">
            <label class="text-sm font-medium"><span>ช่วงคาบที่จะรวม</span>
              <select v-model.number="mergeIndex" :disabled="savingMove" class="rounded-lg border border-slate-300 bg-white px-2 py-2 text-slate-900">
                <option v-for="(choice, index) in mergeOptions" :key="choice.blockIds.join('|')" :value="index">
                  {{ choice.periods.join(' + ') }} {{ choice.room ? ' · ' + (sch.masters.rooms[choice.room] || choice.room) : '' }}
                </option>
              </select>
            </label>
            <button type="button" class="workflow-secondary" :disabled="savingMove"
              @click="saveEdit({ action: 'merge', blockIds: mergeOptions[mergeIndex].blockIds })">รวมคาบ</button>
          </div>
          <p v-if="editing && (editTool === 'move' || savingMove || editError)" role="status" class="mt-2 text-sm" :class="editError ? 'text-red-700' : 'text-slate-700'">{{ moveMessage || 'ลากหรือแตะคาบที่ต้องการย้าย' }}</p>
        </div>

        <p v-if="editing && editTool === 'move' && blockedSlots.length" class="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-700 sm:px-5">
          <span aria-hidden="true">⊘</span><span>ช่องลายแดงวางไม่ได้ แตะเครื่องหมายเพื่อดูเหตุผล</span>
        </p>
        <fieldset v-if="availableRules.length && !sch.loading" class="min-w-0 border-b border-slate-200 px-4 py-3 sm:px-5">
          <legend class="sr-only">กรองตารางตามเงื่อนไข</legend>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p class="text-sm font-bold text-slate-900">กรองตารางตามเงื่อนไข</p>
            <label v-for="rule in availableRules" :key="rule.id"
              class="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-700">
              <input v-model="selectedRules" type="checkbox" :value="rule.id" class="size-4 accent-primary-700" />
              <span>{{ rule.label }}</span>
            </label>
            <button v-if="selectedRules.length" type="button" class="min-h-10 px-2 text-sm font-semibold text-primary-700 underline underline-offset-4"
              @click="selectedRules = []">ล้างตัวกรอง</button>
          </div>
          <p class="mt-2 text-xs text-slate-600">เลือกได้หลายเงื่อนไข ตารางจะแสดงคาบที่ตรงอย่างน้อยหนึ่งเงื่อนไข</p>
          <p v-if="showMeetingHint" class="mt-2 text-sm text-slate-600">ดูช่วงประชุมหัวหน้าได้ในมุมมองครูผู้สอน โดยเลือกครูที่เป็นหัวหน้า</p>
        </fieldset>

        <div class="timetable-viewport max-w-full overflow-x-auto overscroll-x-contain p-1 sm:p-5">
          <div ref="wrap" data-theme-ignore class="schedule-grid min-w-[56rem] bg-white p-2 sm:p-3" :class="mode === 'formal' ? 'font-formal text-black' : ''">
            <div class="grid" :class="mode === 'formal' ? 'border-t border-l border-black' : 'gap-1'" :style="{ gridTemplateColumns: `5.5rem repeat(${periods.length}, minmax(0, 1fr))` }">
              <div class="schedule-day schedule-heading flex min-h-10 items-center px-2 text-sm font-bold"
                :class="mode === 'formal' ? 'border-r border-b border-black' : 'rounded-lg bg-slate-100 text-slate-700'"
                :style="{ gridRow: 1, gridColumn: 1 }">วัน</div>
              <div v-for="p in periods" :key="p" class="schedule-heading flex min-h-10 flex-col items-center justify-center px-1 py-1 text-center text-xs font-bold"
                :class="mode === 'formal' ? 'border-r border-b border-black' : 'rounded-lg bg-slate-100 text-slate-700'"
                :style="{ gridRow: 1, gridColumn: col(p) }">
                <template v-if="LUNCH.includes(p)">พักกลางวัน</template>
                <template v-else>
                  <span>คาบ {{ p }}</span>
                  <span class="schedule-time mt-0.5 font-normal">
                    {{ [hhmm(times[p]?.start), hhmm(times[p]?.end)].filter(Boolean).join('–') }}
                  </span>
                </template>
              </div>

              <template v-for="(d, di) in DAY_TH" :key="d">
                <div class="schedule-day schedule-heading flex min-h-20 items-center px-2 text-sm font-bold"
                  :class="mode === 'formal' ? 'border-r border-b border-black' : 'rounded-lg bg-slate-100 text-slate-700'"
                  :style="{ gridRow: di + 2, gridColumn: 1 }">{{ d }}</div>
                <div v-for="p in periods" :key="`${d}-${p}`" class="schedule-empty min-h-20"
                  :class="[mode === 'formal' ? 'border-r border-b border-black' : 'rounded-lg border border-slate-100', LUNCH.includes(p) ? 'bg-slate-100' : 'bg-white']"
                  :style="{ gridRow: di + 2, gridColumn: col(p) }">
                  <p v-if="showMeeting && di === 1 && p === 8" class="m-1 rounded-md bg-blue-50 px-1.5 py-2 text-center text-xs font-bold text-blue-900">
                    ประชุมหัวหน้า
                  </p>
                </div>
              </template>

              <button v-for="(b, i) in blocks" :key="i" type="button"
                class="z-10 flex min-h-20 min-w-0 flex-col items-center justify-center gap-1 px-1.5 py-1.5 text-center text-xs leading-tight transition hover:brightness-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary-700"
                :class="[{ 'cursor-grab select-none': !isMock && b.blockId, 'touch-none': editing && b.blockId, 'ring-2 ring-primary-700': editing && movingBlock === b.blockId }, mode === 'formal' ? 'schedule-formal-lesson border-r border-b border-black bg-white' : 'schedule-lesson rounded-lg border-2 shadow-sm']"
                :style="blockStyle(b)" :aria-label="`${[b.subjectId, subjectName(b.subjectId)].filter(Boolean).join(' ')}, ${DAY_TH[b.day]}, ${hhmm(b.start)} ถึง ${hhmm(b.end)}`"
                @pointerdown="holdLesson(b, $event)" @click="lessonClick(b)" @keydown="suppressClick = false">
                <span class="font-bold [overflow-wrap:anywhere]">{{ b.subjectId }}</span>
                <span v-if="subjectName(b.subjectId)" :data-no-translate="b.subjectId === 'HOMEROOM' ? null : ''" :class="{ 'line-clamp-2': b.span === 1 }" class="schedule-subject-name font-medium [overflow-wrap:anywhere]">{{ subjectName(b.subjectId) }}</span>
                <span v-for="(line, li) in lines(b).filter(Boolean)" :key="li" :data-no-translate="line.startsWith('ร่วมกับ ') ? null : ''"
                  class="opacity-80 [overflow-wrap:anywhere]">{{ line }}</span>
              </button>
              <div v-for="slot in (editTool === 'move' ? blockedSlots : [])" :key="slot.key" class="move-target blocked-slot"
                :class="{ 'blocked-drag': dragging, 'blocked-detail': inspected?.key === slot.key }"
                :style="{ gridRow: slot.day + 2, gridColumn: col(slot.period) }"
                :data-blocked-slot="slot.key">
                <button type="button" class="blocked-mark" @focus="inspectSlot(slot)" @mouseenter="inspectSlot(slot)" @click="showConflict(slot)"
                  @mouseleave="inspected = null" @blur="inspected = null" :aria-label="[DAY_TH[slot.day], slot.period, slot.reason].join(' · ')">
                  <span aria-hidden="true">⊘</span>
                </button>
                <span v-if="inspected?.key === slot.key" class="blocked-reason">{{ slot.reason }}<strong v-if="hoverLessons.length" class="block" data-no-translate>{{ hoverLessons[0].teacher }} · {{ hoverLessons[0].periods }}</strong></span>
              </div>
              <button v-for="target in (editTool === 'move' ? destinations : [])" :key="target.timeslot_ids[0]" type="button"
                class="move-target z-[15] border-2 border-dashed border-emerald-700 bg-emerald-100 px-1 text-xs font-bold text-emerald-950"
                :style="{ gridRow: target.day + 2, gridColumn: col(Number(target.periods[0])) }"
                :disabled="savingMove" :data-move-start="target.timeslot_ids[0]" @focus="hoverTarget = target" @blur="hoverTarget = null"
                @click="placeMove(target)">
                <span class="sr-only">{{ DAY_TH[target.day] }} · {{ target.periods.join(', ') }}</span>
                ย้ายมาที่นี่
                <span v-if="target.roomChanged" class="block"><span>เปลี่ยนห้องเป็น</span> {{ sch.masters.rooms[target.room] || target.room }}</span>
              </button>
              <div v-for="run in previewRuns" :key="run.start" aria-hidden="true"
                :class="{ 'pointer-events-none': !dragging }" data-move-preview
                class="move-target z-[14] rounded border-[3px] border-emerald-700 bg-emerald-500/20"
                :style="{ gridRow: hoverTarget.day + 2, gridColumn: col(run.start) + ' / span ' + (run.end - run.start + 1) }"></div>
            </div>
          </div>
        </div>

        <div v-if="!viewCells.length && !showMeeting" class="border-t border-slate-100 px-5 py-8 text-center">
          <p class="font-semibold text-slate-700">{{ selectedRules.length ? 'ไม่พบคาบที่ตรงกับเงื่อนไขที่เลือก' : 'ไม่พบรายการเรียน' }}</p>
          <p v-if="!selectedRules.length" class="mt-1 text-sm text-slate-500">ไม่มีข้อมูลตารางสำหรับรายการที่เลือก</p>
        </div>
      </section>

      <section v-if="sch.masters" class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="font-bold text-slate-900">บันทึกและเปิดตารางสอน</h2>
            <p class="mt-1 text-sm text-slate-500">ตั้งชื่อเพื่อเก็บตารางนี้ไว้ และเปิดใช้งานอีกครั้งได้ภายหลัง</p>
          </div>
          <span class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">จัดการข้อมูลตาราง</span>
        </div>
        <div class="mt-4 rounded-xl bg-slate-50 p-3 sm:p-4">
          <SaveName label="ชื่อตารางสอน" :save="saveNamed" :current-id="scheduleId" />
        </div>
        <div v-if="!isMock" class="mt-4 border-t border-slate-100 pt-4">
          <SavedList title="ตารางสอนที่บันทึกไว้" :load="loadSaved" :open="job.open" :refresh-key="refreshKey" />
        </div>
      </section>
    </template>

    <dialog ref="conflictDialog" aria-labelledby="conflict-title" class="m-auto max-h-[85dvh] w-[min(92vw,30rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl backdrop:bg-black/40"
      @click.self="conflictDialog.close()" @close="conflictSlot = null">
      <template v-if="conflictSlot">
        <h2 id="conflict-title" class="text-lg font-bold text-red-700">{{ conflictSlot.reason }}</h2>
        <p class="mt-1 text-sm">{{ DAY_TH[conflictSlot.day] }} · <span>คาบ {{ conflictSlot.period }}</span></p>
        <ul v-if="dialogLessons.length" class="mt-3 divide-y divide-slate-200">
          <li v-for="lesson in dialogLessons" :key="lesson.id" class="space-y-1 py-3 text-sm">
            <p><span>ครูผู้สอน</span> · <strong data-no-translate>{{ lesson.teacher }}</strong></p>
            <p data-no-translate>{{ lesson.subject }}</p>
            <p><span>กลุ่มเรียน</span> · <span data-no-translate>{{ lesson.groups }}</span></p>
            <p><span>คาบที่ชน</span> · {{ lesson.periods }} <template v-if="lesson.room"> · <span>ห้องเรียน</span> <span data-no-translate>{{ lesson.room }}</span></template></p>
          </li>
        </ul>
        <button autofocus class="workflow-secondary mt-4" @click="conflictDialog.close()">ปิดรายละเอียด</button>
      </template>
    </dialog>

    <dialog ref="dlg" aria-labelledby="timetable-lesson-title"
      class="m-auto w-[min(92vw,30rem)] rounded-2xl border border-slate-200 p-0 shadow-2xl backdrop:bg-black/40"
      @click="onDialogClick">
      <div v-if="selected && sch.masters" class="overflow-hidden">
        <div class="flex items-start justify-between gap-4 bg-primary-800 p-5 text-white">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-primary-100">รายละเอียดคาบเรียน</p>
            <h2 id="timetable-lesson-title" class="mt-1 text-xl font-bold">{{ selected.subjectId }}</h2>
            <p class="mt-1 text-sm text-primary-100">{{ subjectName(selected.subjectId) }}</p>
          </div>
          <button type="button" class="grid size-9 shrink-0 place-items-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white" aria-label="ปิดหน้าต่าง" @click="dlg.close()">
            <X class="size-5" aria-hidden="true" />
          </button>
        </div>
        <div class="p-5">
          <dl class="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-3 text-sm">
            <dt class="text-slate-500">กลุ่มเรียน</dt>
            <dd class="font-medium text-slate-800">{{ selected.groupIds.map((g) => `${g} ${sch.masters.groups[g] ?? ''}`.trim()).join(', ') }}</dd>
            <dt class="text-slate-500">ครูผู้สอน</dt>
            <dd class="font-medium text-slate-800">{{ sch.masters.teachers[selected.teacherId] ?? selected.teacherId }}</dd>
            <dt class="text-slate-500">ห้องเรียน</dt>
            <dd class="font-medium text-slate-800">{{ selected.roomId ? (sch.masters.rooms[selected.roomId]?.trim() || selected.roomId) : 'ไม่ใช้ห้อง' }}</dd>
            <dt class="text-slate-500">วัน</dt>
            <dd class="font-medium text-slate-800">{{ DAY_TH[selected.day] }}</dd>
            <dt class="text-slate-500">เวลา</dt>
            <dd class="font-medium text-slate-800">{{ hhmm(selected.start) }}–{{ hhmm(selected.end) }}</dd>
            <dt class="text-slate-500">จำนวนคาบ</dt>
            <dd class="font-medium text-slate-800">{{ selected.span }} คาบ (คาบ {{ selected.startPeriod }}{{ selected.span > 1 ? `–${selected.endPeriod}` : '' }})</dd>
          </dl>
          <button autofocus type="button" class="mt-5 min-h-10 w-full rounded-xl bg-primary-700 px-4 py-2 font-semibold text-white transition hover:bg-primary-800" @click="dlg.close()">ปิดรายละเอียด</button>
        </div>
      </div>
    </dialog>
  </main>
</template>
<style scoped>
.blocked-slot {
  position: relative;
  z-index: 11;
  pointer-events: none;
  border-radius: .35rem;
  box-shadow: inset 0 0 0 1px #b6505e;
  background: repeating-linear-gradient(135deg, transparent 0 8px, rgb(168 40 57 / 9%) 8px 10px);
}
.blocked-drag { pointer-events: auto; }
.blocked-mark {
  position: absolute; right: 1px; bottom: 1px; pointer-events: auto;
  display: grid; place-items: center; min-width: 24px; min-height: 24px;
  background: #84243a; color: white; border-radius: .35rem;
}
.blocked-detail { z-index: 13; box-shadow: inset 0 0 0 2px #a82640; }
.blocked-reason {
  position: absolute; inset: auto 0 0; padding: .35rem;
  background: #742438; color: white; font-size: .75rem; line-height: 1.3; text-align: center;
}

:global(.held-lesson) {
  position: fixed;
  z-index: 1000;
  pointer-events: none;
  max-width: min(18rem, 80vw);
  padding: .65rem .85rem;
  border: 2px solid;
  border-radius: .65rem;
  box-shadow: 0 6px 18px rgb(0 0 0 / 22%);
  font-size: .875rem;
  font-weight: 700;
}

@media (max-width: 47.999rem) {
  .timetable-viewport .schedule-subject-name {
    display: none;
  }

  .timetable-viewport .schedule-day {
    position: sticky;
    left: 0;
    z-index: 20;
  }

  .timetable-viewport .font-formal .schedule-day {
    background-color: white;
  }
}
</style>
