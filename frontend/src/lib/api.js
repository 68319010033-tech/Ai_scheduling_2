import * as mock from './mockApi'

export const isMock = import.meta.env.VITE_USE_MOCK === 'true'

let refreshing = null // คำขอ refresh ที่ค้างอยู่ ใช้ร่วมกันทุกคำขอ
const NO_REFRESH = ['/auth/config', '/auth/login', '/auth/register', '/auth/google', '/auth/refresh', '/auth/logout', '/auth/forgot-password', '/auth/reset-password']

function refreshSession() {
  refreshing ||= fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => (refreshing = null))
  return refreshing
}

async function request(method, path, body, headers = {}, retried = false) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401 && !NO_REFRESH.includes(path)) {
    if (!retried && (await refreshSession())) return request(method, path, body, headers, true)
    window.dispatchEvent(new Event('auth:expired'))
  }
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

// บัญชีผู้ใช้
let authConfig
export const getAuthConfig = () => (authConfig ||= request('GET', '/auth/config').catch((error) => {
  authConfig = undefined
  throw error
}))
export const getMe = () => request('GET', '/auth/me')
export const login = (body) => request('POST', '/auth/login', body)
export const register = (body) => request('POST', '/auth/register', body)
export const googleLogin = (credential) => request('POST', '/auth/google', { credential })
export const logout = () => request('POST', '/auth/logout')
export const forgotPassword = (email) => request('POST', '/auth/forgot-password', { email })
export const resetPassword = (token, password) => request('POST', '/auth/reset-password', { token, password })

export const importDataset = (files, mode = 'auto') =>
  isMock ? mock.importDataset(files) : request('POST', '/datasets/import', { files, mode })

export const createSolveJob = (payload, idempotencyKey) =>
  isMock ? mock.createSolveJob(payload) : request('POST', '/solve-jobs', payload, { 'Idempotency-Key': idempotencyKey })

export const getSolveJob = (id) => (isMock ? mock.getSolveJob(id) : request('GET', `/solve-jobs/${id}`))

export const cancelSolveJob = (id) => (isMock ? mock.cancelSolveJob(id) : request('POST', `/solve-jobs/${id}/cancel`))
export const getSchedule = (id) => (isMock ? mock.getSchedule(id) : request('GET', `/schedules/${id}`))

// บันทึก / เปิดซ้ำ (ใช้กับ backend จริงเท่านั้น)
const real = (method, path, body) =>
  isMock ? Promise.reject(new Error('โหมดจำลองยังไม่รองรับการบันทึก')) : request(method, path, body)

export const getAvailableSlots = (id, blockId) =>
  real('POST', `/schedules/${encodeURIComponent(id)}/available-slots`, { blockId })
export const editSchedule = (id, body) => real('POST', `/schedules/${encodeURIComponent(id)}/edit`, body)

export const saveDecisions = (id, body) => real('PUT', `/datasets/${id}/decisions`, body)
export const applySuggestions = (id, body) => real('POST', `/datasets/${id}/suggestions/apply`, body)

export const saveDataset = (id, name) => real('POST', `/datasets/${id}/save`, { name })
export const listDatasets = () => real('GET', '/datasets')
export const getDataset = (id) => real('GET', `/datasets/${id}`)
export const deleteDataset = (id) => real('DELETE', `/datasets/${id}`)

export const saveSchedule = (id, name) => real('POST', `/schedules/${id}/save`, { name })
export const listSchedules = () => real('GET', '/schedules')