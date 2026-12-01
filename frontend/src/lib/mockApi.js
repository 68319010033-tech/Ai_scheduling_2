import { scheduleFixture } from '../mocks/schedule'
const jobs = new Map()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export async function importDataset() {
  await wait(300)
  return { datasetId: 'mock-dataset', version: 1 }
}
export async function createSolveJob() {
  const jobId = `mock-job-${Date.now()}`
  jobs.set(jobId, { start: Date.now(), cancelled: false })
  return { jobId }
}
export async function getSolveJob(id) {
  const j = jobs.get(id)
  if (!j) throw Object.assign(new Error('ไม่พบงาน'), { status: 404, code: 'NOT_FOUND' })
  if (j.cancelled) return { id, status: 'cancelled' }
  const t = Date.now() - j.start
  if (t < 1500) return { id, status: 'queued' }
  if (t < 5000) return { id, status: 'running' }
  return { id, status: 'succeeded', scheduleId: 'mock-schedule' }
}
export async function cancelSolveJob(id) {
  const j = jobs.get(id)
  if (j) j.cancelled = true
  return { status: 'cancelled' }
}
export async function getSchedule() {
  await wait(200)
  return structuredClone(scheduleFixture)
}