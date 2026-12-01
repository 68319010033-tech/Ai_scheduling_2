<script setup>
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { House, Upload, ClipboardCheck, Cpu, CalendarDays, Download, Menu, X } from '@lucide/vue'

const items = [
  { to: '/', label: 'à¸«à¸™à¹‰à¸²à¸«à¸¥à¸±à¸', icon: House },
  { to: '/upload', label: 'à¸™à¸³à¹€à¸‚à¹‰à¸²à¸‚à¹‰à¸­à¸¡à¸¹à¸¥', icon: Upload },
  { to: '/validate', label: 'à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸šà¸‚à¹‰à¸­à¸¡à¸¹à¸¥', icon: ClipboardCheck },
  { to: '/generate', label: 'à¸ˆà¸±à¸”à¸•à¸²à¸£à¸²à¸‡à¸ªà¸­à¸™', icon: Cpu },
  { to: '/timetable', label: 'à¸•à¸²à¸£à¸²à¸‡à¸ªà¸­à¸™', icon: CalendarDays },
  { to: '/export', label: 'à¸ªà¹ˆà¸‡à¸­à¸­à¸', icon: Download },
]

const route = useRoute()
const open = ref(false)
const trigger = ref(null)

function closeDrawer() {
  open.value = false
  nextTick(() => trigger.value?.focus())
}
function onKey(e) {
  if (e.key === 'Escape' && open.value) closeDrawer()
}
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
watch(() => route.path, () => { open.value = false })
</script>

<template>
  <!-- Desktop rail -->
  <aside
    class="group fixed inset-y-0 left-0 z-30 hidden w-[76px] flex-col overflow-hidden border-r border-slate-200 bg-white
           transition-[width] duration-300 hover:w-64 focus-within:w-64 md:flex"
  >
    <div class="flex h-16 items-center gap-3 px-5 font-bold text-primary-900">
      <CalendarDays class="size-8 shrink-0 text-primary-700" />
      <span class="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
        à¸ˆà¸±à¸”à¸•à¸²à¸£à¸²à¸‡à¸ªà¸­à¸™
      </span>
    </div>
    <nav class="flex-1 space-y-1 px-3" aria-label="à¸‚à¸±à¹‰à¸™à¸•à¸­à¸™à¸à¸²à¸£à¸—à¸³à¸‡à¸²à¸™">
      <RouterLink v-for="item in items" :key="item.to" :to="item.to" custom
        v-slot="{ href, navigate, isActive, isExactActive }">
        <a :href="href" @click="navigate"
          :aria-current="(item.to === '/' ? isExactActive : isActive) ? 'page' : undefined"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium"
          :class="(item.to === '/' ? isExactActive : isActive)
            ? 'bg-primary-700 text-white'
            : 'text-slate-700 hover:bg-primary-50'">
          <component :is="item.icon" class="size-5 shrink-0" />
          <span class="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
            {{ item.label }}
          </span>
        </a>
      </RouterLink>
    </nav>
    <div class="border-t border-slate-200 p-3 text-sm text-slate-500">
      <span class="whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover:opacity-100">à¸šà¸±à¸à¸Šà¸µà¸œà¸¹à¹‰à¹ƒà¸Šà¹‰</span>
    </div>
  </aside>

  <!-- Mobile top bar -->
  <header class="fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 md:hidden">
    <button ref="trigger" class="rounded-lg p-2 hover:bg-primary-50" aria-label="à¹€à¸›à¸´à¸”à¹€à¸¡à¸™à¸¹"
      :aria-expanded="open" @click="open = true">
      <Menu class="size-6" />
    </button>
    <span class="font-bold text-primary-900">à¸ˆà¸±à¸”à¸•à¸²à¸£à¸²à¸‡à¸ªà¸­à¸™</span>
  </header>

  <!-- Mobile drawer -->
  <div v-if="open" class="fixed inset-0 z-40 md:hidden">
    <div class="absolute inset-0 bg-black/40" @click="closeDrawer"></div>
    <div class="absolute inset-y-0 left-0 w-[85vw] max-w-xs bg-white p-4 shadow-xl" role="dialog" aria-modal="true" aria-label="à¹€à¸¡à¸™à¸¹">
      <button class="mb-4 rounded-lg p-2 hover:bg-primary-50" aria-label="à¸›à¸´à¸”à¹€à¸¡à¸™à¸¹" @click="closeDrawer">
        <X class="size-6" />
      </button>
      <nav class="space-y-1">
        <RouterLink v-for="item in items" :key="item.to" :to="item.to" custom
          v-slot="{ href, navigate, isActive, isExactActive }">
          <a :href="href" @click="navigate"
            class="flex items-center gap-3 rounded-lg px-3 py-2.5 font-medium"
            :class="(item.to === '/' ? isExactActive : isActive) ? 'bg-primary-700 text-white' : 'text-slate-700 hover:bg-primary-50'">
            <component :is="item.icon" class="size-5" />{{ item.label }}
          </a>
        </RouterLink>
      </nav>
    </div>
  </div>

  <main class="px-4 pb-8 pt-20 md:pl-[100px] md:pr-6 md:pt-8">
    <RouterView />
  </main>
</template>
