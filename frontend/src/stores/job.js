import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import * as api from '../lib/api'

// TODO: ยืนยัน ID กฎกับเพื่อน (ชุดนี้มาจากคู่มือ CLAUDE-frontend.md)
export const RULES = [
  { id: 'room.type_match', label: 'ประเภทห้องตรงกับวิชา', desc: 'วิชาทฤษฎีใช้ห้องทฤษฎี วิชาที่มีปฏิบัติใช้ห้องอื่น' },
  { id: 'teacher.leader_meeting', label: 'ประชุมหัวหน้า', desc: 'วันอังคาร คาบ 8' },
  { id: 'class.homeroom', label: 'โฮมรูม', desc: 'อย่างน้อย 1 คาบต่อสัปดาห์ต่อกลุ่ม โดยครูที่ปรึกษา' },
  { id: 'time.activity_lock', label: 'กิจกรรม', desc: 'วันพุธ คาบ 8–9' },
  { id: 'class.shared_groups', label: 'เรียนร่วม 2 กลุ่ม', desc: 'วิชารหัส 20000 / 30000 เรียนร่วมกัน' },
]
const POLL_MS = 1500
const DONE = ['succeeded', 'failed', 'cancelled']

export const useJobStore = defineStore('job', () => {
  const rules = ref(Object.fromEntries(RULES.map((r) => [r.id, true])))
  const status = ref('idle') // idle | submitting | queued | running | succeeded | failed | cancelled
  const jobId = ref('')
  const scheduleId = ref('')
  const error = ref(null)
  const elapsed = ref(0)
  const usedRules = ref(null)
  let pollTimer = null
  let tickTimer = null
  let startedAt = 0
  let pendingPayload = ''
  let pendingKey = '' // ใช้ key เดิมซ้ำเมื่อ retry คำขอเดิมที่ยังส่งไม่สำเร็จ

  const stale = computed(
    () => status.value === 'succeeded' && JSON.stringify(usedRules.value) !== JSON.stringify(rules.value),
  )

  function stop() {
    clearTimeout(pollTimer)
    clearInterval(tickTimer)
  }
  function fail(e) {
    stop()
    status.value = 'failed'
    error.value = { status: e.status, code: e.code, message: e.message, details: e.details }
  }
  function setAll(value) {
    for (const r of RULES) rules.value[r.id] = value
  }

  // เปิดตารางที่บันทึกไว้
  function open(id) {
    stop()
    jobId.value = ''
    error.value = null
    status.value = 'idle'
    scheduleId.value = id
  }

  async function start(datasetId, datasetVersion) {
    stop()
    error.value = null
    scheduleId.value = ''
    status.value = 'submitting'
    usedRules.value = { ...rules.value }
    const payload = { datasetId, datasetVersion, rules: { ...rules.value } }
    const serialized = JSON.stringify(payload)
    if (pendingPayload !== serialized) {
      pendingPayload = serialized
      pendingKey = ''
    }
    pendingKey ||= crypto.randomUUID()
    try {
      const res = await api.createSolveJob(
        payload,
        pendingKey,
      )
      pendingKey = ''
      jobId.value = res.jobId
      status.value = 'queued'
      startedAt = Date.now()
      elapsed.value = 0
      tickTimer = setInterval(() => (elapsed.value = (Date.now() - startedAt) / 1000), 200)
      poll()
    } catch (e) {
      if (e.status >= 400 && e.status < 500) pendingKey = ''
      fail(e)
    }
  }

  async function poll() {
    try {
      const j = await api.getSolveJob(jobId.value)
      status.value = j.status
      if (DONE.includes(j.status)) {
        stop()
        if (j.status === 'succeeded') scheduleId.value = j.scheduleId
        if (j.status === 'failed') {
          error.value = { ...j.error, message: j.error?.message || j.diagnosis || 'ตัวแก้ปัญหาล้มเหลว' }
        }
        return
      }
      pollTimer = setTimeout(poll, POLL_MS)
    } catch (e) {
      fail(e)
    }
  }

  async function cancel() {
    try {
      await api.cancelSolveJob(jobId.value)
      stop()
      status.value = 'cancelled'
    } catch (e) {
      fail(e)
    }
  }

  return { rules, status, jobId, scheduleId, error, elapsed, stale, start, cancel, setAll, open }
})