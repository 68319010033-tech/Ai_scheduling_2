<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { Printer, X } from '@lucide/vue'
import { useScheduleSource } from '../lib/exportSource'
import { DAY_LABELS } from '../lib/exportCsv'
import { KIND_LABEL, buildModels, cellLines } from '../lib/timetableModel'
import '../styles/printSheet.css'
import sheetCss from '../styles/printSheet.css?inline'

const FONT_URL = 'https://fonts.googleapis.com/css2?family=Sarabun:wght@400;700&display=swap'
const LUNCH_PERIOD = 5
const KINDS = ['group', 'teacher', 'room']

const props = defineProps({ modelValue: { type: Boolean, default: false } })
const emit = defineEmits(['update:modelValue'])

const { scheduleRows, tables } = useScheduleSource()

// <dialog> แบบ modal: โฟกัสถูกกักไว้ในหน้าต่าง, Esc ปิดได้, คลิกฉากหลังปิดได้
const dlg = ref(null)
const syncDialog = async (open) => {
  await nextTick()
  if (!dlg.value) return
  if (open && !dlg.value.open) dlg.value.showModal()
  else if (!open && dlg.value.open) dlg.value.close()
}
watch(() => props.modelValue, syncDialog)
onMounted(() => props.modelValue && syncDialog(true))
const close = () => emit('update:modelValue', false)
const onBackdrop = (e) => e.target === dlg.value && dlg.value.close()

const all = computed(() => Object.fromEntries(KINDS.map((k) => [k, buildModels(scheduleRows.value, tables.value, k)])))
const teachers = computed(() => all.value.group.teachers)

const layout = ref('landscape') // landscape = 1 ตาราง/หน้า A4 นอน, portrait = 2 ตาราง/หน้า A4 ตั้ง
const selected = ref({ group: [], teacher: [], room: [] })
let initialised = false
watch(
  () => props.modelValue && all.value.group.models.length,
  (n) => {
    if (n && !initialised) {
      initialised = true
      selected.value.group = all.value.group.models.map((m) => m.id)
    }
  },
  { immediate: true },
)

const toggle = (kind, id) => {
  const list = selected.value[kind]
  selected.value[kind] = list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
}
const selectAll = (kind) => (selected.value[kind] = all.value[kind].models.map((m) => m.id))
const clearAll = (kind) => (selected.value[kind] = [])

const sheets = computed(() =>
  KINDS.flatMap((k) => all.value[k].models.filter((m) => selected.value[k].includes(m.id))),
)
const pages = computed(() => (layout.value === 'portrait' ? Math.ceil(sheets.value.length / 2) : sheets.value.length))

// แปลงบล็อกของวันหนึ่งเป็นช่อง <td> (colspan = จำนวนคาบที่ผสาน)
function dayRow(m, d) {
  const blocks = m.blocks.filter((b) => b.day === d)
  const out = []
  let i = 0
  while (i < m.periods.length) {
    const p = m.periods[i]
    const b = blocks.find((x) => x.start === p)
    if (b) {
      const span = m.periods.filter((q) => q >= b.start && q <= b.end).length
      out.push({ kind: 'block', span, lines: cellLines(b.cell, teachers.value, m.kind) })
      i += span
    } else {
      out.push({ kind: p === LUNCH_PERIOD ? 'lunch' : 'empty', span: 1 })
      i++
    }
  }
  return out
}

const area = ref(null)
const printing = ref(false)
const printError = ref('')

async function printNow() {
  if (!area.value || !sheets.value.length) return
  printing.value = true
  printError.value = ''
  const frame = document.createElement('iframe')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  document.body.appendChild(frame)
  const cleanup = () => {
    frame.remove()
    printing.value = false
  }
  try {
    const doc = frame.contentDocument
    const orient = layout.value === 'portrait' ? 'portrait' : 'landscape'
    doc.open()
    doc.write(
      `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>ตารางเรียน</title>` +
        `<link rel="stylesheet" href="${FONT_URL}">` +
        `<style>@page{size:A4 ${orient};margin:10mm}html,body{margin:0;background:#fff}${sheetCss}</style>` +
        `</head><body>${area.value.innerHTML}</body></html>`,
    )
    doc.close()
    await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 2000))])
    frame.contentWindow.addEventListener('afterprint', cleanup)
    setTimeout(cleanup, 120000)
    frame.contentWindow.focus()
    frame.contentWindow.print()
  } catch (e) {
    printError.value = e?.message || 'เปิดหน้าต่างพิมพ์ไม่สำเร็จ'
    cleanup()
  }
}

const card = 'rounded-2xl border border-slate-200 bg-white p-5'
const primary =
  'inline-flex items-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40'
const link = 'rounded-md px-2 py-1 text-sm font-semibold text-primary-700 hover:bg-slate-100'
const chip = (on) =>
  `rounded-full border px-3 py-1 text-sm ${on ? 'border-primary-700 bg-primary-700 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`
</script>

<template>
  <dialog
    ref="dlg"
    class="m-auto max-h-[92vh] w-[min(96vw,64rem)] overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-0 shadow-xl backdrop:bg-slate-900/50"
    aria-labelledby="print-title"
    @close="close"
    @click="onBackdrop"
  >
    <div v-if="modelValue" class="flex max-h-[92vh] flex-col">
      <header class="flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
        <div>
          <h2 id="print-title" class="text-xl font-bold text-emerald-900">พิมพ์ / บันทึกเป็น PDF</h2>
          <p class="mt-1 text-sm text-slate-600">เลือกตารางที่ต้องการ ดูตัวอย่าง แล้วกดพิมพ์ จากนั้นเลือก “บันทึกเป็น PDF” ในหน้าต่างพิมพ์ของเบราว์เซอร์</p>
        </div>
        <button type="button" autofocus class="rounded-lg p-2 text-slate-600 hover:bg-slate-100" aria-label="ปิด" @click="dlg.close()">
          <X class="size-5" />
        </button>
      </header>

      <div class="space-y-4 overflow-y-auto p-5">
        <section v-if="!all.group.models.length" :class="card">
          <h3 class="text-lg font-semibold text-emerald-900">ยังไม่มีผลลัพธ์ให้พิมพ์</h3>
          <p class="mt-1 text-slate-600">ต้องมีตารางสอนและข้อมูล timeslot ที่นำเข้าไว้ก่อน</p>
        </section>

        <template v-else>
          <section :class="card">
            <h3 class="text-lg font-semibold text-emerald-900">รูปแบบหน้ากระดาษ</h3>
            <div class="mt-3 flex flex-wrap gap-4">
              <label class="flex items-center gap-2"><input v-model="layout" type="radio" value="landscape" /> A4 แนวนอน 1 ตาราง/หน้า</label>
              <label class="flex items-center gap-2"><input v-model="layout" type="radio" value="portrait" /> A4 แนวตั้ง 2 ตาราง/หน้า</label>
            </div>
            <p v-if="layout === 'portrait'" class="mt-2 text-sm text-slate-500">แนวตั้งตัวอักษรเล็กลง ถ้าวิชาเยอะจนตารางล้นครึ่งหน้า ให้ใช้แนวนอน</p>
          </section>

          <section v-for="k in KINDS" :key="k" :class="card">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-lg font-semibold text-emerald-900">{{ KIND_LABEL[k] }} ({{ selected[k].length }}/{{ all[k].models.length }})</h3>
              <div>
                <button type="button" :class="link" @click="selectAll(k)">เลือกทั้งหมด</button>
                <button type="button" :class="link" @click="clearAll(k)">ล้าง</button>
              </div>
            </div>
            <p v-if="!all[k].models.length" class="mt-2 text-sm text-slate-500">ไม่มีข้อมูลในมุมมองนี้</p>
            <div v-else class="mt-3 flex flex-wrap gap-2">
              <button
                v-for="m in all[k].models"
                :key="m.id"
                type="button"
                :class="chip(selected[k].includes(m.id))"
                :aria-pressed="selected[k].includes(m.id)"
                :title="m.name"
                @click="toggle(k, m.id)"
              >
                {{ k === 'room' ? m.name || m.id : m.id }} · {{ m.periodCount }} คาบ
              </button>
            </div>
          </section>

          <section>
            <h3 class="mb-2 text-lg font-semibold text-emerald-900">ตัวอย่าง</h3>
            <p v-if="!sheets.length" class="text-slate-500">เลือกกลุ่ม ครู หรือห้องอย่างน้อย 1 รายการ</p>
            <div class="preview overflow-x-auto">
              <div ref="area">
                <article v-for="m in sheets" :key="m.kind + m.id" :class="['sheet', layout === 'portrait' ? 'port' : 'land']">
                  <h2>ตารางเรียน{{ KIND_LABEL[m.kind] }} {{ m.name || m.id }}<template v-if="m.kind !== 'room' && m.name"> ({{ m.id }})</template></h2>
                  <table class="tt-sum">
                    <colgroup><col class="c-code" /><col /><col style="width: 9%" /><col style="width: 9%" /><col style="width: 10%" /><col style="width: 10%" /></colgroup>
                    <thead>
                      <tr><th>รหัสวิชา</th><th>ชื่อวิชา</th><th>ทฤษฎี</th><th>ปฏิบัติ</th><th>หน่วยกิต</th><th>รวมคาบ</th></tr>
                    </thead>
                    <tbody>
                      <tr v-for="s in m.subjects" :key="s.id">
                        <td>{{ s.id }}</td><td class="tl">{{ s.name }}</td><td>{{ s.theory }}</td><td>{{ s.practice }}</td><td>{{ s.credit }}</td><td>{{ s.total }}</td>
                      </tr>
                    </tbody>
                  </table>
                  <table class="tt-grid">
                    <thead>
                      <tr>
                        <th>วัน / คาบ</th>
                        <th v-for="p in m.periods" :key="p">
                          {{ p === 5 ? 'พักกลางวัน' : p }}<small>{{ m.periodTime.get(p) }}</small>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="d in m.days" :key="d">
                        <th>{{ DAY_LABELS[d] }}</th>
                        <td v-for="(c, i) in dayRow(m, d)" :key="i" :colspan="c.span" :class="`tt-${c.kind}`">
                          <div v-if="c.lines" class="blk">
                            <b>{{ c.lines[0] }}</b><span v-for="(l, j) in c.lines.slice(1)" :key="j">{{ l }}</span>
                          </div>
                          <template v-else-if="c.kind === 'lunch'">พัก</template>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </article>
              </div>
            </div>
          </section>
        </template>
      </div>

      <footer v-if="all.group.models.length" class="border-t border-slate-200 bg-white px-5 py-3" aria-live="polite">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-slate-700">เลือก {{ sheets.length }} ตาราง ประมาณ <b>{{ pages }}</b> หน้า</p>
          <div class="flex gap-2">
            <button type="button" class="rounded-lg border border-slate-300 bg-white px-4 py-2.5 font-semibold text-slate-700 hover:bg-slate-50" @click="dlg.close()">ปิด</button>
            <button type="button" :class="primary" :disabled="!sheets.length || printing" @click="printNow">
              <Printer class="size-5" /> {{ printing ? 'กำลังเปิดหน้าต่างพิมพ์…' : 'พิมพ์ / บันทึกเป็น PDF' }}
            </button>
          </div>
        </div>
        <p class="mt-2 text-sm text-slate-500">ในหน้าต่างพิมพ์ ปิด “ส่วนหัวและส่วนท้าย” และตั้งระยะขอบเป็นค่าเริ่มต้น เพื่อให้ขอบหน้าตรงกับตัวอย่าง</p>
        <p v-if="printError" role="alert" class="mt-2 text-sm text-red-700">{{ printError }}</p>
      </footer>
    </div>
  </dialog>
</template>