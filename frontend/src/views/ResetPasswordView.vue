<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { Eye, EyeOff, Loader2, CheckCircle2 } from '@lucide/vue'
import { resetPassword } from '../lib/api'

const route = useRoute()
const router = useRouter()
const token = String(route.query.token || '')
const password = ref('')
const confirm = ref('')
const show = ref(false)
const submitting = ref(false)
const error = ref('')
const done = ref(false)

const pwError = computed(() =>
  password.value && password.value.length < 8 ? 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' : '')
const mismatch = computed(() => confirm.value && confirm.value !== password.value)

async function submit() {
  error.value = ''
  if (password.value.length < 8) return (error.value = 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร')
  if (password.value !== confirm.value) return (error.value = 'รหัสผ่านไม่ตรงกัน')
  submitting.value = true
  try {
    await resetPassword(token, password.value)
    done.value = true
    // เอา token ออกจาก URL/history
    router.replace({ path: '/reset-password' })
  } catch (e) {
    error.value = e.status === 400 || e.status === 410
      ? 'ลิงก์นี้ใช้ไม่ได้แล้วหรือหมดอายุ กรุณาขอลิงก์ใหม่'
      : e.message
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="flex min-h-svh items-center justify-center bg-[#f5f8f7] p-4">
    <section class="workflow-panel w-full max-w-md">
      <div v-if="done" aria-live="polite" class="text-center">
        <CheckCircle2 class="mx-auto size-10 text-primary-700" />
        <h1 class="mt-3 text-2xl font-bold text-[#064e3b] leading-[1.35]">ตั้งรหัสผ่านใหม่แล้ว</h1>
        <p class="mt-2 text-slate-600">ใช้รหัสผ่านใหม่เข้าสู่ระบบได้ทันที</p>
        <RouterLink to="/login"
          class="mt-5 inline-block rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600">
          เข้าสู่ระบบ
        </RouterLink>
      </div>

      <div v-else-if="!token" role="alert">
        <h1 class="text-2xl font-bold text-[#064e3b] leading-[1.35]">ไม่พบลิงก์ตั้งรหัสผ่าน</h1>
        <p class="mt-2 text-slate-600">เปิดลิงก์จากอีเมลอีกครั้ง หรือขอลิงก์ใหม่</p>
        <RouterLink to="/forgot-password" class="mt-4 inline-block font-semibold text-primary-700 underline">
          ขอลิงก์ใหม่
        </RouterLink>
      </div>

      <template v-else>
        <h1 class="text-2xl font-bold text-[#064e3b] leading-[1.35]">ตั้งรหัสผ่านใหม่</h1>
        <p class="mt-1 text-slate-600">ตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณ</p>

        <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
          <div>
            <label for="pw" class="block font-medium text-slate-800">รหัสผ่านใหม่</label>
            <div class="relative">
              <input :aria-invalid="!!pwError" aria-describedby="new-password-hint" id="pw" v-model="password" :type="show ? 'text' : 'password'" autocomplete="new-password"
                :class="pwError ? 'border-red-500' : 'border-slate-300'"
                class="mt-1 w-full rounded-lg border px-3 py-2.5 pr-11" />
              <button type="button" @click="show = !show"
                :aria-label="show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'"
                class="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800">
                <EyeOff v-if="show" class="size-5" /><Eye v-else class="size-5" />
              </button>
            </div>
            <p id="new-password-hint" v-if="pwError" class="mt-1 text-sm text-red-700">{{ pwError }}</p>
            <p v-else id="new-password-hint" class="mt-1 text-sm text-slate-500">อย่างน้อย 8 ตัวอักษร</p>
          </div>

          <div>
            <label for="pw2" class="block font-medium text-slate-800">ยืนยันรหัสผ่านใหม่</label>
            <input :aria-invalid="!!mismatch" :aria-describedby="mismatch ? 'password-mismatch' : undefined" id="pw2" v-model="confirm" :type="show ? 'text' : 'password'" autocomplete="new-password"
              :class="mismatch ? 'border-red-500' : 'border-slate-300'"
              class="mt-1 w-full rounded-lg border px-3 py-2.5" />
            <p id="password-mismatch" v-if="mismatch" class="mt-1 text-sm text-red-700">รหัสผ่านไม่ตรงกัน</p>
          </div>

          <p v-if="error" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-red-700">
            {{ error }}
            <RouterLink v-if="error.includes('ลิงก์ใหม่')" to="/forgot-password" class="font-semibold underline">ขอลิงก์ใหม่</RouterLink>
          </p>

          <button type="submit" :disabled="submitting"
            class="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed">
            <Loader2 v-if="submitting" class="size-5 animate-spin" />
            {{ submitting ? 'กำลังบันทึก…' : 'บันทึกรหัสผ่านใหม่' }}
          </button>
        </form>
      </template>
    </section>
  </main>
</template>