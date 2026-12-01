<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff } from '@lucide/vue'
import { forgotPassword, getAuthConfig } from '../lib/api'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const mode = ref(route.path === '/register' ? 'register' : route.path === '/forgot-password' ? 'forgot' : 'login')
const notice = ref('')
const form = reactive({ name: '', email: '', password: '' })
const errors = reactive({ name: '', email: '', password: '' })
const showPassword = ref(false)
const busy = ref(false)
const error = ref('')
const config = ref(null)
const configError = ref('')
const googleBox = ref(null)
const isRegister = computed(() => mode.value === 'register')
const isForgot = computed(() => mode.value === 'forgot')
const title = computed(() => ({ login: 'เข้าสู่ระบบ', register: 'สมัครสมาชิก', forgot: 'ลืมรหัสผ่าน' })[mode.value])

function setMode(m) {
  mode.value = m
  error.value = ''
  notice.value = ''
  Object.assign(errors, { name: '', email: '', password: '' })
}
function check() {
  errors.name = isRegister.value && form.name.trim().length < 2 ? 'กรุณากรอกชื่ออย่างน้อย 2 ตัวอักษร' : ''
  errors.email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? '' : 'กรุณากรอกอีเมลให้ถูกต้อง'
  errors.password = isForgot.value
    ? ''
    : !form.password
      ? 'กรุณากรอกรหัสผ่าน'
      : isRegister.value && form.password.length < 6
        ? 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'
        : ''
  return !errors.name && !errors.email && !errors.password
}
function done() {
  const r = String(route.query.redirect ?? '')
  router.replace(r.startsWith('/') && !r.startsWith('//') ? r : '/')
}
async function run(action) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await action()
    done()
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
async function sendReset() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    notice.value = (await forgotPassword(form.email.trim())).message
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
function submit() {
  if (!check()) return
  if (isForgot.value) return sendReset()
  const body = { email: form.email.trim(), password: form.password }
  run(() => (isRegister.value ? auth.register({ name: form.name.trim(), ...body }) : auth.login(body)))
}

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client?hl=th'
    s.onload = resolve
    s.onerror = () => {
      s.remove()
      reject(new Error('โหลดปุ่ม Google ไม่สำเร็จ'))
    }
    document.head.appendChild(s)
  })
}

onMounted(async () => {
  try {
    config.value = await getAuthConfig()
    if ((isRegister.value && !config.value.selfRegister) || (isForgot.value && !config.value.passwordResetEnabled)) setMode('login')
  } catch {
    configError.value = 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบแล้วรีเฟรชหน้า'
    return
  }
  if (!config.value.googleEnabled || !config.value.googleClientId) return
  try {
    await loadGoogle()
    await nextTick()
    if (!googleBox.value) return
    window.google.accounts.id.initialize({
      client_id: config.value.googleClientId,
      callback: ({ credential }) => run(() => auth.google(credential)),
    })
    window.google.accounts.id.renderButton(googleBox.value, { theme: 'outline', size: 'large', width: 320 })
  } catch (e) {
    configError.value = e.message
  }
})

const DAYS = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์']
const SAMPLE = ['bg-green-200', 'bg-sky-200', '', 'bg-amber-200', 'bg-rose-200', '', 'bg-violet-200', 'bg-green-200', 'bg-sky-200', '']
const FIELD = 'mt-1 w-full rounded-lg border bg-white px-3 py-2.5 font-normal text-slate-900'
</script>

<template>
  <main class="grid min-h-screen bg-[#f4f8f6] lg:grid-cols-2">
    <section class="hidden flex-col justify-center gap-6 bg-[#064e3b] p-12 text-white lg:flex">
      <div>
        <h2 class="text-3xl font-bold leading-snug">ระบบจัดตารางสอนอัตโนมัติ</h2>
        <p class="mt-2 text-green-100">นำเข้าข้อมูล ตรวจสอบ จัดตาราง และส่งออกได้ในที่เดียว</p>
      </div>
      <figure class="rounded-2xl bg-white p-4 text-slate-700">
        <div class="space-y-1" aria-hidden="true">
          <div v-for="(d, i) in DAYS" :key="d" class="grid grid-cols-[4rem_repeat(5,1fr)] items-center gap-1 text-xs">
            <span>{{ d }}</span>
            <span v-for="p in 5" :key="p" class="h-9 rounded" :class="SAMPLE[(i * 3 + p) % SAMPLE.length] || 'bg-slate-100'"></span>
          </div>
        </div>
        <figcaption class="mt-3 text-center text-sm text-slate-500">ภาพตัวอย่างตารางสอน</figcaption>
      </figure>
    </section>

    <section class="flex items-center justify-center p-5">
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 class="text-2xl font-bold leading-snug text-[#064e3b]">{{ title }}</h1>
        <p v-if="!config && !configError" role="status" class="mt-3 text-sm text-slate-600">กำลังเชื่อมต่อเซิร์ฟเวอร์ ครั้งแรกอาจใช้เวลาประมาณ 30 วินาที</p>
        <p v-if="configError" role="alert" class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[#b91c1c]">{{ configError }}</p>

        <form class="mt-4 space-y-4" novalidate @submit.prevent="submit">
          <label v-if="isRegister" class="block text-sm font-semibold">
            ชื่อ
            <input v-model="form.name" type="text" autocomplete="name" :class="[FIELD, errors.name ? 'border-red-500' : 'border-slate-300']" :aria-invalid="!!errors.name" />
            <span v-if="errors.name" role="alert" class="font-normal text-[#b91c1c]">{{ errors.name }}</span>
          </label>
          <label class="block text-sm font-semibold">
            อีเมล
            <input v-model="form.email" type="email" autocomplete="email" :class="[FIELD, errors.email ? 'border-red-500' : 'border-slate-300']" :aria-invalid="!!errors.email" />
            <span v-if="errors.email" role="alert" class="font-normal text-[#b91c1c]">{{ errors.email }}</span>
          </label>
          <div v-if="!isForgot">
            <label for="password" class="block text-sm font-semibold">รหัสผ่าน</label>
            <div class="relative">
              <input id="password" v-model="form.password" :type="showPassword ? 'text' : 'password'"
                :autocomplete="isRegister ? 'new-password' : 'current-password'"
                :class="[FIELD, 'pr-11', errors.password ? 'border-red-500' : 'border-slate-300']" :aria-invalid="!!errors.password" />
              <button type="button" class="absolute right-2 top-1/2 mt-0.5 -translate-y-1/2 p-1 text-slate-500"
                :aria-label="showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'" @click="showPassword = !showPassword">
                <component :is="showPassword ? EyeOff : Eye" class="size-5" />
              </button>
            </div>
            <span v-if="errors.password" role="alert" class="text-sm text-[#b91c1c]">{{ errors.password }}</span>
          </div>

          <div v-if="mode === 'login' && config?.passwordResetEnabled" class="text-right text-sm">
            <button type="button" class="font-semibold text-[#047857] underline" @click="setMode('forgot')">ลืมรหัสผ่าน?</button>
          </div>

          <p v-if="notice" role="status" class="rounded-lg bg-green-50 px-3 py-2 text-[#064e3b]">{{ notice }}</p>
          <p v-if="error" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-[#b91c1c]">{{ error }}</p>
          <button type="submit" :disabled="busy"
            class="w-full rounded-lg bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40">
            {{ busy ? 'กำลังดำเนินการ…' : isForgot ? 'ส่งลิงก์ตั้งรหัสผ่านใหม่' : title }}
          </button>
        </form>

        <div v-if="config?.googleEnabled" v-show="!isForgot" ref="googleBox" class="mt-4 flex justify-center"></div>

        <p v-if="isForgot" class="mt-4 text-center text-sm">
          <button type="button" class="font-semibold text-[#047857] underline" @click="setMode('login')">กลับไปเข้าสู่ระบบ</button>
        </p>
        <p v-else-if="isRegister || config?.selfRegister" class="mt-4 text-center text-sm">
          {{ isRegister ? 'มีบัญชีแล้ว?' : 'ยังไม่มีบัญชี?' }}
          <button type="button" class="font-semibold text-[#047857] underline" @click="setMode(isRegister ? 'login' : 'register')">
            {{ isRegister ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก' }}
          </button>
        </p>
      </div>
    </section>
  </main>
</template>