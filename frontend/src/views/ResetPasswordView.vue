<script setup>
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { resetPassword } from '../lib/api'

const token = String(useRoute().query.token ?? '')
const password = ref('')
const confirm = ref('')
const show = ref(false)
const busy = ref(false)
const error = ref('')
const message = ref('')

async function submit() {
  error.value =
    password.value.length < 6
      ? 'รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร'
      : password.value !== confirm.value
        ? 'รหัสผ่านทั้งสองช่องไม่ตรงกัน'
        : ''
  if (error.value || busy.value) return
  busy.value = true
  try {
    message.value = (await resetPassword(token, password.value)).message
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-[#f4f8f6] p-5">
    <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 class="text-2xl font-bold leading-snug text-[#064e3b]">ตั้งรหัสผ่านใหม่</h1>
      <p v-if="!token" role="alert" class="mt-4 text-[#b91c1c]">ลิงก์ไม่ถูกต้อง กรุณาขอลิงก์ใหม่จากหน้าเข้าสู่ระบบ</p>
      <p v-else-if="message" role="status" class="mt-4 rounded-lg bg-green-50 px-3 py-2 text-[#064e3b]">{{ message }}</p>
      <form v-else class="mt-4 space-y-4" novalidate @submit.prevent="submit">
        <label class="block text-sm font-semibold">
          รหัสผ่านใหม่
          <input v-model="password" :type="show ? 'text' : 'password'" autocomplete="new-password"
            class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
        </label>
        <label class="block text-sm font-semibold">
          ยืนยันรหัสผ่านใหม่
          <input v-model="confirm" :type="show ? 'text' : 'password'" autocomplete="new-password"
            class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal" />
        </label>
        <label class="flex items-center gap-2 text-sm"><input v-model="show" type="checkbox" /> แสดงรหัสผ่าน</label>
        <p v-if="error" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-[#b91c1c]">{{ error }}</p>
        <button type="submit" :disabled="busy"
          class="w-full rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40">
          {{ busy ? 'กำลังบันทึก…' : 'บันทึกรหัสผ่านใหม่' }}
        </button>
      </form>
      <RouterLink to="/login" class="mt-4 block text-center text-sm font-semibold text-[#047857] underline">ไปหน้าเข้าสู่ระบบ</RouterLink>
    </div>
  </main>
</template>
