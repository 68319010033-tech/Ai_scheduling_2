<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowRight, BookOpen, CalendarDays, Eye, EyeOff, GraduationCap } from '@lucide/vue'
import { forgotPassword, getAuthConfig } from '../lib/api'
import { useAuthStore } from '../stores/auth'
import { locale, theme } from '../lib/preferences'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const mode = computed(() => route.path === '/register' ? 'register' : route.path === '/forgot-password' ? 'forgot' : 'login')
const notice = ref('')
const form = reactive({ name: '', email: '', password: '' })
const errors = reactive({ name: '', email: '', password: '' })
const showPassword = ref(false)
const busy = ref(false)
const error = ref('')
const config = ref(null)
const configError = ref('')
const googleBox = ref(null)
let googleIdentity
const isRegister = computed(() => mode.value === 'register')
const isForgot = computed(() => mode.value === 'forgot')
const title = computed(() => ({ login: 'เข้าสู่ระบบ', register: 'สมัครสมาชิก', forgot: 'ลืมรหัสผ่าน' })[mode.value])

function setMode(m) {
  const path = { login: '/login', register: '/register', forgot: '/forgot-password' }[m]
  router.push({ path, query: route.query })
}
watch(mode, () => {
  showPassword.value = false
  form.password = ''
  error.value = ''
  notice.value = ''
  Object.assign(errors, { name: '', email: '', password: '' })
})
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
async function submit(event) {
  if (!check()) {
    const element = event.currentTarget
    await nextTick()
    element.querySelector('[aria-invalid="true"]')?.focus()
    return
  }
  if (isForgot.value) return sendReset()
  const body = { email: form.email.trim(), password: form.password }
  run(() => (isRegister.value ? auth.register({ name: form.name.trim(), ...body }) : auth.login(body)))
}

function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = resolve
    s.onerror = () => {
      s.remove()
      reject(new Error('โหลดปุ่ม Google ไม่สำเร็จ'))
    }
    document.head.appendChild(s)
  })
}

function renderGoogleButton() {
  const container = googleBox.value
  if (!googleIdentity || !container || isForgot.value) return
  container.replaceChildren()
  googleIdentity.renderButton(container, {
    theme: theme.value === 'dark' ? 'outline_dark' : 'outline',
    locale: locale.value,
    size: 'large',
    width: Math.min(320, Math.max(1, container.clientWidth - 24)),
  })
}

watch([theme, locale, isForgot], renderGoogleButton, { flush: 'post' })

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
    googleIdentity = window.google.accounts.id
    googleIdentity.initialize({
      client_id: config.value.googleClientId,
      callback: ({ credential }) => run(() => auth.google(credential)),
    })
    renderGoogleButton()
  } catch (e) {
    configError.value = e.message
  }
})

const FIELD = 'mt-1 w-full min-h-12 rounded-xl border bg-[#fbfdfc] px-3 py-2.5 font-normal text-slate-900'
</script>

<template>
  <main class="auth-page">
    <div class="auth-shell">
      <aside class="auth-visual">

        <div class="visual-content">
          <div class="brand">
            <div class="brand-icon">
              <GraduationCap :size="25" />
            </div>
            <span>AI SCHEDULING</span>
          </div>

          <div class="visual-main">
            <h2>
              วางแผนตารางสอน<br />
              <span>ให้เป็นเรื่องง่าย</span>
            </h2>

            <p class="visual-description">
              ระบบช่วยจัดตารางเรียนและตารางสอน
              ให้การบริหารจัดการภายในสถานศึกษาเป็นเรื่องง่ายขึ้น
            </p>

            <!-- ตัวอย่างตารางเรียน -->
            <div class="schedule-card">
              <div class="schedule-head">
                <div>
                  <h3>ตารางเรียนตัวอย่าง</h3>
                </div>
                <div class="schedule-icon">
                  <CalendarDays :size="20" />
                </div>
              </div>

              <div class="schedule-grid" aria-hidden="true">
                <div class="day-label"></div>
                <div v-for="day in ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.']" :key="day" class="day-label">
                  {{ day }}
                </div>

                <template v-for="(period, index) in ['08:30', '09:30', '10:30', '13:00']" :key="period">
                  <div class="time-label">{{ period }}</div>
                  <div
                    v-for="day in 5"
                    :key="`${index}-${day}`"
                    class="schedule-cell"
                    :class="`lesson-${(index + day) % 5}`"
                  >
                    <span v-if="(index + day) % 3 !== 0">
                      {{ ['คณิต', 'วิทย์', 'ภาษา', 'อังกฤษ', 'สังคม'][(index + day) % 5] }}
                    </span>
                  </div>
                </template>
              </div>

            </div>
          </div>
        </div>
      </aside>


      <section class="auth-form-side">
        <div class="form-container">
          <div class="mb-7 text-center">
            <div class="mx-auto mb-4 grid size-13 place-items-center rounded-2xl bg-primary-50 text-primary-700">
              <BookOpen class="size-6" aria-hidden="true" />
            </div>
            <p class="mb-2 text-sm font-semibold text-primary-700 lg:hidden">AI Scheduling</p>
            <h1 class="text-3xl font-extrabold text-primary-900">{{ title }}</h1>
            <p v-if="mode === 'login'" class="mt-2 text-sm text-slate-600">เข้าสู่พื้นที่ทำงานจัดตารางสอน</p>
          </div>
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
              <button type="button" class="absolute right-1 top-1/2 mt-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-slate-500"
                :aria-label="showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'" @click="showPassword = !showPassword">
                <component :is="showPassword ? EyeOff : Eye" class="size-5" />
              </button>
            </div>
            <span v-if="errors.password" role="alert" class="text-sm text-[#b91c1c]">{{ errors.password }}</span>
          </div>

          <div v-if="mode === 'login' && config?.passwordResetEnabled" class="text-right text-sm">
            <button type="button" class="font-semibold text-primary-700 underline underline-offset-4" @click="setMode('forgot')">ลืมรหัสผ่าน?</button>
          </div>

          <p v-if="notice" role="status" class="rounded-lg bg-green-50 px-3 py-2 text-[#064e3b]">{{ notice }}</p>
          <p v-if="error" role="alert" class="rounded-lg bg-red-50 px-3 py-2 text-[#b91c1c]">{{ error }}</p>
          <button type="submit" :disabled="busy"
            class="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40">
            {{ busy ? 'กำลังดำเนินการ…' : isForgot ? 'ส่งลิงก์ตั้งรหัสผ่านใหม่' : title }}
            <ArrowRight v-if="!busy" class="size-4" aria-hidden="true" />
          </button>
        </form>

        <div v-if="config?.googleEnabled" v-show="!isForgot" ref="googleBox" :data-dark="theme === 'dark' ? '' : null" data-no-translate class="google-sign-in mt-4 flex justify-center"></div>

        <p v-if="isForgot" class="mt-4 text-center text-sm">
          <button type="button" class="font-semibold text-primary-700 underline underline-offset-4" @click="setMode('login')">กลับไปเข้าสู่ระบบ</button>
        </p>
        <p v-else-if="isRegister || config?.selfRegister" class="mt-4 text-center text-sm">
          {{ isRegister ? 'มีบัญชีแล้ว?' : 'ยังไม่มีบัญชี?' }}
          <button type="button" class="font-semibold text-primary-700 underline underline-offset-4" @click="setMode(isRegister ? 'login' : 'register')">
            {{ isRegister ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก' }}
          </button>
        </p>
        </div>
      </section>
    </div>
  </main>
</template>
<style scoped>
.auth-shell {
  display: grid;
  min-height: 100svh;
  background: white;
  grid-template-columns: minmax(0, 1fr) minmax(0, .92fr);
}

.auth-visual {
  position: relative;
  overflow: hidden;
  color: white;
  background:
    radial-gradient(ellipse at 15% 10%, rgba(79, 190, 135, .24), transparent 38%),
    linear-gradient(145deg, #123e30 0%, #0c3026 55%, #09251f 100%);
}

.visual-content {
  position: relative;
  z-index: 1;
  min-height: 100vh;
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: clamp(28px, 4vw, 64px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 1.6px;
}

.brand-icon {
  width: 43px;
  height: 43px;
  display: grid;
  place-items: center;
  color: #d5f9e5;
  background: rgba(255,255,255,.13);
  border: 1px solid rgba(255,255,255,.16);
  border-radius: 13px;
}

.visual-main {
  width: 100%;
  max-width: 510px;
  margin: auto;
  padding: 45px 0;
}

.visual-main h2 {
  color: white;
  margin: 23px 0 12px;
  font-size: clamp(30px, 3.5vw, 43px);
  line-height: 1.45;
  font-weight: 800;
  letter-spacing: -.8px;
}

.visual-main h2 span {
  color: #8de0b3;
}

.visual-description {
  max-width: 420px;
  color: #c3d9ce;
  font-size: 14px;
  line-height: 1.9;
}

/* Schedule mockup */
.schedule-card {
  margin-top: 25px;
  padding: 19px;
  color: #e9f5ed;
  background: rgba(255,255,255,.075);
  border: 1px solid rgba(255,255,255,.13);
  border-radius: 17px;
}

.schedule-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
}

.schedule-head h3 {
  color: inherit;
  font-size: 15px;
  font-weight: 700;
}

.schedule-icon {
  display: grid;
  place-items: center;
  width: 37px;
  height: 37px;
  color: #b5edcb;
  background: rgba(255,255,255,.1);
  border-radius: 11px;
}

.schedule-grid {
  display: grid;
  grid-template-columns: 48px repeat(5, minmax(0, 1fr));
  gap: 5px;
}

.day-label,
.time-label {
  display: grid;
  place-items: center;
  min-height: 27px;
  color: #c2d9cc;
  font-size: 10px;
  font-weight: 700;
}

.time-label {
  color: #9db9aa;
  font-size: 9px;
}

.schedule-cell {
  min-height: 34px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 5px;
  font-size: 8px;
  font-weight: 700;
}

.lesson-0 { background: rgba(101, 207, 153, .28); color: #c8f5dc; }
.lesson-1 { background: rgba(108, 169, 225, .25); color: #c8e5ff; }
.lesson-2 { background: rgba(231, 195, 112, .22); color: #ffe9b8; }
.lesson-3 { background: rgba(196, 157, 225, .24); color: #eedaff; }
.lesson-4 { background: rgba(255,255,255,.08); color: #d7e7dd; }


.auth-form-side {
  display: grid;
  min-width: 0;
  place-items: center;
  padding: clamp(20px, 5vw, 56px);
}

.form-container {
  width: 100%;
  max-width: 390px;
  min-width: 0;
  overflow-wrap: anywhere;
}

@media (max-width: 850px) {
  .auth-shell { grid-template-columns: minmax(0, 1fr); }
  .auth-visual { display: none; }
}
.google-sign-in[data-dark] :deep(> div:has(iframe)) {
  background: transparent !important;
}

/* Google's embedded button includes an outer gutter. Mask it relative to the iframe,
   since the surrounding widget can be narrower than the iframe itself. */
.google-sign-in[data-dark] :deep(iframe[src^="https://accounts.google.com/gsi/button"]) {
  clip-path: inset(2px 10px round 4px);
  display: block;
  background: transparent;
  color-scheme: dark;
}

.google-sign-in[data-dark]:focus-within {
  outline: 2px solid #a7f3d0;
  outline-offset: 2px;
  border-radius: 8px;
}
</style>
