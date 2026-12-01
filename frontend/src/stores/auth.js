import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from '../lib/api'

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null)
  const checked = ref(false)
  let lastEmail = ''

  function setUser(data) {
    const u = data?.user ?? data
    // เปลี่ยนบัญชี: โหลดหน้าใหม่เพื่อล้างข้อมูลของบัญชีเดิมใน store
    if (lastEmail && u?.email && u.email !== lastEmail) window.location.assign('/')
    lastEmail = u?.email ?? lastEmail
    user.value = u
    checked.value = true
  }
  async function ensure() {
    if (checked.value) return user.value
    try {
      setUser(await api.getMe())
    } catch (e) {
      user.value = null
      if (e.status === 401) checked.value = true // ปัญหาเครือข่ายให้ลองใหม่ได้
    }
    return user.value
  }
  // เรียก /me หลัง login เพื่อยืนยันว่า cookie ใช้งานได้จริง
  async function login(body) {
    await api.login(body)
    setUser(await api.getMe())
  }
  async function register(body) {
    await api.register(body)
    setUser(await api.getMe())
  }
  async function google(credential) {
    await api.googleLogin(credential)
    setUser(await api.getMe())
  }
  async function logout() {
    await api.logout()
    window.location.assign('/login')
  }
  function expire() {
    user.value = null
    checked.value = true
  }

  return { user, ensure, login, register, google, logout, expire }
})