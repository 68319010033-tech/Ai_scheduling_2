<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { House, Upload, ClipboardCheck, Cpu, CalendarDays, GraduationCap, Download, Menu, PanelLeftClose, PanelLeftOpen, X, LogOut } from '@lucide/vue'

const items = [
  { to: '/', label: 'หน้าหลัก', icon: House },
  { to: '/upload', label: 'นำเข้าข้อมูล', icon: Upload },
  { to: '/validate', label: 'ตรวจสอบข้อมูล', icon: ClipboardCheck },
  { to: '/generate', label: 'จัดตารางสอน', icon: Cpu },
  { to: '/timetable', label: 'ตารางสอน', icon: CalendarDays },
  { to: '/export', label: 'ส่งออก', icon: Download },
]

const route = useRoute()
const open = ref(false)
const railExpanded = ref(true)
const trigger = ref(null)
const drawer = ref(null)
const closeButton = ref(null)

const auth = useAuthStore()
const leaving = ref(false)
const logoutError = ref('')
async function logout() {
  leaving.value = true
  logoutError.value = ''
  try {
    await auth.logout()
  } catch (e) {
    logoutError.value = `ออกจากระบบไม่สำเร็จ: ${e.message}`
    leaving.value = false
  }
}

function closeDrawer() {
  open.value = false
  nextTick(() => trigger.value?.focus())
}
function onKey(e) {
  if (!open.value || !drawer.value?.getClientRects().length) return
  if (e.key === 'Escape') closeDrawer()
  if (e.key !== 'Tab') return
  const controls = drawer.value?.querySelectorAll('a[href], button:not(:disabled)')
  if (!controls?.length) return
  const first = controls[0]
  const last = controls[controls.length - 1]
  const wraps = e.shiftKey ? document.activeElement === first : document.activeElement === last
  if (wraps) {
    e.preventDefault()
    if (e.shiftKey) last.focus()
    else first.focus()
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
watch(() => route.path, () => {
  if (open.value) closeDrawer()
})
watch(open, async (visible) => {
  if (!visible) return
  await nextTick()
  closeButton.value?.focus()
})
</script>

<template>
  <!-- Desktop rail -->
  <aside
    class="fixed inset-y-0 left-0 z-30 hidden flex-col overflow-y-auto border-r border-slate-200 bg-white lg:flex"
    :class="railExpanded ? 'w-60' : 'w-[76px]'"
  >
    <div class="flex flex-wrap items-center gap-2 px-3 py-4" :class="railExpanded ? 'justify-between' : 'justify-center'">
      <div class="flex min-w-0 items-center gap-2">
        <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-700 text-white"><GraduationCap class="size-6" aria-hidden="true" /></span>
        <span v-if="railExpanded" class="text-sm font-bold text-primary-900">AI Scheduling</span>
      </div>
      <button type="button" class="grid size-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-primary-50"
        :aria-expanded="railExpanded" aria-controls="desktop-navigation"
        :aria-label="railExpanded ? 'ย่อแถบเมนู' : 'ขยายแถบเมนู'" @click="railExpanded = !railExpanded">
        <component :is="railExpanded ? PanelLeftClose : PanelLeftOpen" class="size-5" aria-hidden="true" />
      </button>
    </div>
    <nav id="desktop-navigation" class="flex-1 space-y-1 px-3" aria-label="ขั้นตอนการทำงาน">
      <RouterLink v-for="item in items" :key="item.to" :to="item.to" custom
        v-slot="{ href, navigate, isActive, isExactActive }">
        <a :href="href" @click="navigate" :title="railExpanded ? undefined : item.label"
          :aria-current="(item.to === '/' ? isExactActive : isActive) ? 'page' : undefined"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium"
          :class="(item.to === '/' ? isExactActive : isActive)
            ? 'bg-primary-50 text-primary-900'
            : 'text-slate-700 hover:bg-primary-50'">
          <component :is="item.icon" class="size-5 shrink-0" />
          <span class="whitespace-nowrap" :class="{ 'sr-only': !railExpanded }">
            {{ item.label }}
          </span>
        </a>
      </RouterLink>
    </nav>
    <div v-if="auth.user" class="border-t border-slate-200 p-3 text-sm">
      <p v-if="railExpanded" class="truncate px-3 pb-1 text-slate-600">
        {{ auth.user.name || auth.user.email }}
      </p>
      <button type="button" aria-label="ออกจากระบบ" :disabled="leaving" @click="logout"
        class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-slate-700 hover:bg-primary-50 disabled:opacity-40">
        <LogOut class="size-5 shrink-0" />
        <span class="whitespace-nowrap" :class="{ 'sr-only': !railExpanded }">ออกจากระบบ</span>
      </button>
      <p v-if="logoutError" role="alert" class="break-words px-1 text-xs text-red-700">{{ logoutError }}</p>
    </div>
  </aside>

  <!-- Mobile top bar -->
  <header class="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:hidden">
    <button ref="trigger" type="button" class="rounded-lg p-2 hover:bg-primary-50" aria-label="เปิดเมนู"
      :aria-expanded="open" aria-controls="mobile-navigation" @click="open = true">
      <Menu class="size-6" />
    </button>
    <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-700 text-white"><GraduationCap class="size-6" aria-hidden="true" /></span>
    <span class="font-bold text-primary-900">AI Scheduling</span>
  </header>

  <!-- Mobile drawer -->
  <div v-if="open" class="fixed inset-0 z-40 lg:hidden">
    <div class="absolute inset-0 bg-black/40" @click="closeDrawer"></div>
    <div id="mobile-navigation" ref="drawer" class="absolute inset-y-0 left-0 w-[85vw] max-w-xs overflow-y-auto bg-white p-4 shadow-xl" role="dialog" aria-modal="true" aria-label="เมนู">
      <button ref="closeButton" class="mb-4 rounded-lg p-2 hover:bg-primary-50" aria-label="ปิดเมนู" @click="closeDrawer">
        <X class="size-6" />
      </button>
      <nav class="space-y-1">
        <RouterLink v-for="item in items" :key="item.to" :to="item.to" custom
          v-slot="{ href, navigate, isActive, isExactActive }">
          <a :href="href" @click="navigate"
            :aria-current="(item.to === '/' ? isExactActive : isActive) ? 'page' : undefined"
            class="flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium"
            :class="(item.to === '/' ? isExactActive : isActive) ? 'bg-primary-50 text-primary-900' : 'text-slate-700 hover:bg-primary-50'">
            <component :is="item.icon" class="size-5" />{{ item.label }}
          </a>
        </RouterLink>
      </nav>
      <div v-if="auth.user" class="mt-4 border-t border-slate-200 pt-3">
        <p class="truncate px-3 pb-1 text-sm text-slate-500">{{ auth.user.name || auth.user.email }}</p>
        <button type="button" :disabled="leaving" @click="logout"
          class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 font-medium text-slate-700 hover:bg-primary-50 disabled:opacity-40">
          <LogOut class="size-5" />ออกจากระบบ
        </button>
        <p v-if="logoutError" role="alert" class="px-3 text-sm text-red-700">{{ logoutError }}</p>
      </div>
    </div>
  </div>

  <main class="px-4 pb-8 pt-20 sm:px-6 lg:pt-8" :class="railExpanded ? 'lg:ml-60' : 'lg:ml-[76px]'">
    <RouterView />
  </main>
</template>