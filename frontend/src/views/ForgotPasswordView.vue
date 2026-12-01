<script setup>
import { ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Loader2, MailCheck } from 'lucide-vue-next'
import { requestPasswordReset } from '../lib/authApi'

const email = ref('')
const error = ref('')
const submitting = ref(false)
const sent = ref(false)

async function submit() {
  error.value = ''
  const v = email.value.trim()
  if (!v) return (error.value = 'กรุณากรอกอีเมล')
  if (!/^\S+@\S+\.\S+$/.test(v)) return (error.value = 'รูปแบบอีเมลไม่ถูกต้อง')
  submitting.value = true
  try {
    await requestPasswordReset(v)
    sent.value = true // แสดงข้อความเดียวกันเสมอ ไม่บอกว่ามีอีเมลนี้ในระบบหรือไม่
  } catch (e) {
    error.value = e.message
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="min-h-screen bg-[#f4f8f6] flex items-center justify-center p-4">
    <section class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <template v-if="!sent">
        <h1 class="text-2xl font-bold text-[#064e3b] leading-[1.35]">ลืมรหัสผ่าน</h1>
        <p class="mt-1 text-slate-600">กรอกอีเมลที่ใช้สมัคร เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้</p>

        <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
          <div>
            <label for="email" class="block font-medium text-slate-800">อีเมล</label>
            <input id="email" v-model="email" type="email" autocomplete="email"
              :aria-invalid="!!error" aria-describedby="err"
              :class="error ? 'border-red-500' : 'border-slate-300'"
              class="mt-1 w-full rounded-lg border px-3 py-2.5" />
          </div>
          <p id="err" v-if="error" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-red-700">{{ error }}</p>

          <button type="submit" :disabled="submitting"
            class="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed">
            <Loader2 v-if="submitting" class="size-5 animate-spin" />
            {{ submitting ? 'กำลังส่ง…' : 'ส่งลิงก์ตั้งรหัสผ่านใหม่' }}
          </button>
        </form>
      </template>

      <div v-else aria-live="polite" class="text-center">
        <MailCheck class="mx-auto size-10 text-primary-700" />
        <h1 class="mt-3 text-2xl font-bold text-[#064e3b] leading-[1.35]">ตรวจสอบอีเมลของคุณ</h1>
        <p class="mt-2 text-slate-600">
          หากอีเมลนี้มีบัญชีอยู่ เราได้ส่งลิงก์ตั้งรหัสผ่านใหม่ไปแล้ว ลิงก์ใช้ได้ครั้งเดียวและมีอายุจำกัด
          หากไม่พบ ลองดูในจดหมายขยะ
        </p>
        <button type="button" class="mt-4 text-primary-700 underline" @click="sent = false">ส่งอีกครั้ง</button>
      </div>

      <p class="mt-5 text-center">
        <RouterLink to="/login" class="font-semibold text-primary-700 underline">กลับไปเข้าสู่ระบบ</RouterLink>
      </p>
    </section>
  </main>
</template>