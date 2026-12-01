// เรียก API ฝั่ง auth — ใช้ cookie แบบ HTTP-only (credentials: 'include')
async function post(path, body) {
  let res
  try {
    res = await fetch(`/api${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    throw { code: 'NETWORK', message: 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง' }
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw {
      status: res.status,
      code: data?.error?.code,
      message: data?.error?.message || 'เกิดข้อผิดพลาด ลองอีกครั้ง',
      details: data?.error?.details,
    }
  }
  return data
}

export const registerUser = (name, email, password) => post('/auth/register', { name, email, password })
export const requestPasswordReset = (email) => post('/auth/forgot-password', { email })
export const resetPassword = (token, password) => post('/auth/reset-password', { token, password })