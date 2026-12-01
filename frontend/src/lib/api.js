import * as mock from './mockApi'

export const isMock = import.meta.env.VITE_USE_MOCK === 'true'

async function request(method, path, body, headers = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    const err = new Error(data?.error?.message || `คำขอล้มเหลว (HTTP ${res.status})`)
    err.status = res.status
    err.code = data?.error?.code
    err.details = data?.error?.details
    throw err
  }
  return data
}

export const importDataset = (files) =>
  isMock ? mock.importDataset(files) : request('POST', '/datasets/import', { files })

export const createSolveJob = (payload, idempotencyKey) =>
  isMock ? mock.createSolveJob(payload) : request('POST', '/solve-jobs', payload, { 'Idempotency-Key': idempotencyKey })

export const getSolveJob = (id) => (isMock ? mock.getSolveJob(id) : request('GET', `/solve-jobs/${id}`))

export const cancelSolveJob = (id) => (isMock ? mock.cancelSolveJob(id) : request('POST', `/solve-jobs/${id}/cancel`))
export const getSchedule = (id) => (isMock ? mock.getSchedule(id) : request('GET', `/schedules/${id}`))