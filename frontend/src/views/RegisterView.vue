<script setup>
import { ref, computed } from 'vue'
import { useRouter, RouterLink } from 'vue-router'
import { Eye, EyeOff, Loader2 } from 'lucide-vue-next'
import { registerUser } from '../lib/authApi'

const router = useRouter()
const name = ref('')
const email = ref('')
const password = ref('')
const confirm = ref('')
const show = ref(false)
const touched = ref({})
const submitting = ref(false)
const serverError = ref('')

const errors = computed(() => ({
  name: name.value.trim() ? '' : 'กรุณากรอกชื่อ-นามสกุล',
  email: !email.value.trim()
    ? 'กรุณากรอกอีเมล'
    : /^\S+@\S+\.\S+$/.test(email.value.trim()) ? '' : 'รูปแบบอีเมลไม่ถูกต้อง',
  password: !password.value
    ? 'กรุณาตั้งรหัสผ่าน'
    : password.value.length < 8 ? 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร' : '',
  confirm: confirm.value === password.value ? '' : 'รหัสผ่านไม่ตรงกัน',
}))
const valid = computed(() => Object.values(errors.value).every((e) => !e))
const touch = (k) => (touched.value[k] = true)
const showErr = (k) => touched.value[k] && errors.value[k]
const border = (k) =>
  showErr(k) ? 'border-red-500' : touched.value[k] && !errors.value[k] ? 'border-green-600' : 'border-slate-300'

async function submit() {
  Object.keys(errors.value).forEach(touch)
  if (!valid.value || submitting.value) return
  submitting.value = true
  serverError.value = ''
  try {
    await registerUser(name.value.trim(), email.value.trim(), password.value)
    router.replace('/') // backend ตั้ง cookie ให้แล้ว
  } catch (e) {
    serverError.value =
      e.status === 409 ? 'อีเมลนี้ถูกใช้สมัครแล้ว ลองเข้าสู่ระบบแทน' : e.message
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <main class="min-h-screen bg-[#f4f8f6] flex items-center justify-center p-4">
    <section class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 class="text-2xl font-bold text-[#064e3b] leading-[1.35]">สมัครสมาชิก</h1>
      <p class="mt-1 text-slate-600">สร้างบัญชีเพื่อเริ่มจัดตารางสอน</p>

      <form class="mt-6 space-y-4" novalidate @submit.prevent="submit">
        <div>
          <label for="name" class="block font-medium text-slate-800">ชื่อ-นามสกุล</label>
          <input id="name" v-model="name" autocomplete="name" @blur="touch('name')"
            :aria-invalid="!!showErr('name')" aria-describedby="name-err"
            :class="border('name')" class="mt-1 w-full rounded-lg border px-3 py-2.5" />
          <p id="name-err" v-if="showErr('name')" class="mt-1 text-sm text-red-700">{{ errors.name }}</p>
        </div>

        <div>
          <label for="email" class="block font-medium text-slate-800">อีเมล</label>
          <input id="email" v-model="email" type="email" autocomplete="email" @blur="touch('email')"
            :aria-invalid="!!showErr('email')" aria-describedby="email-err"
            :class="border('email')" class="mt-1 w-full rounded-lg border px-3 py-2.5" />
          <p id="email-err" v-if="showErr('email')" class="mt-1 text-sm text-red-700">{{ errors.email }}</p>
        </div>

        <div>
          <label for="pw" class="block font-medium text-slate-800">รหัสผ่าน</label>
          <div class="relative">
            <input id="pw" v-model="password" :type="show ? 'text' : 'password'" autocomplete="new-password"
              @blur="touch('password')" :aria-invalid="!!showErr('password')" aria-describedby="pw-err"
              :class="border('password')" class="mt-1 w-full rounded-lg border px-3 py-2.5 pr-11" />
            <button type="button" @click="show = !show"
              :aria-label="show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'"
              class="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800">
              <EyeOff v-if="show" class="size-5" /><Eye v-else class="size-5" />
            </button>
          </div>
          <p id="pw-err" v-if="showErr('password')" class="mt-1 text-sm text-red-700">{{ errors.password }}</p>
          <p v-else class="mt-1 text-sm text-slate-500">อย่างน้อย 8 ตัวอักษร</p>
        </div>

        <div>
          <label for="pw2" class="block font-medium text-slate-800">ยืนยันรหัสผ่าน</label>
          <input id="pw2" v-model="confirm" :type="show ? 'text' : 'password'" autocomplete="new-password"
            @blur="touch('confirm')" :aria-invalid="!!showErr('confirm')" aria-describedby="pw2-err"
            :class="border('confirm')" class="mt-1 w-full rounded-lg border px-3 py-2.5" />
          <p id="pw2-err" v-if="showErr('confirm')" class="mt-1 text-sm text-red-700">{{ errors.confirm }}</p>
        </div>

        <p v-if="serverError" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-red-700">{{ serverError }}</p>

        <button type="submit" :disabled="submitting"
          class="flex w-full items-center justify-center gap-2 rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:opacity-40 disabled:cursor-not-allowed">
          <Loader2 v-if="submitting" class="size-5 animate-spin" />
          {{ submitting ? 'กำลังสมัคร…' : 'สมัครสมาชิก' }}
        </button>
      </form>

      <p class="mt-5 text-center text-slate-600">
        มีบัญชีอยู่แล้ว?
        <RouterLink to="/login" class="font-semibold text-primary-700 underline">เข้าสู่ระบบ</RouterLink>
      </p>
    </section>
  </main>
</template>