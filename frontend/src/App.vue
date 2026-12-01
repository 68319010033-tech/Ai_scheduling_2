<template>
  <div v-localize class="app-root min-h-screen overflow-hidden bg-[#f4f8f6] text-slate-800 transition-colors duration-300 dark:bg-[#0b1220] dark:text-slate-100">
    <PreferencesMenu :class="{ 'hidden lg:flex': route.meta.preferencesInDrawer }" />

    <div v-if="routeAssetFailed" role="alert"
      class="fixed inset-x-4 bottom-4 z-[70] mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white p-4 text-slate-900 shadow-lg">
      <p class="min-w-0 flex-1 text-sm">
        {{ locale === 'en' ? 'This page could not load. Reload to get the latest version.' : 'เปิดหน้านี้ไม่ได้ กรุณาโหลดหน้าใหม่เพื่อใช้เวอร์ชันล่าสุด' }}
      </p>
      <button type="button" class="workflow-primary" @click="reloadPage">
        {{ locale === 'en' ? 'Reload page' : 'โหลดหน้าใหม่' }}
      </button>
    </div>

    <RouterView v-slot="{ Component }">
      <component :is="Component" v-if="Component" />

      <main v-else class="relative grid min-h-screen place-items-center overflow-hidden px-5 py-24 sm:px-8">
        <!-- Soft ambient background -->
        <div aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden">
          <div class="absolute -left-40 -top-40 size-[28rem] rounded-full bg-emerald-200/35 blur-3xl dark:bg-emerald-900/20"></div>
          <div class="absolute -bottom-48 -right-32 size-[32rem] rounded-full bg-teal-200/30 blur-3xl dark:bg-cyan-950/25"></div>
          <div class="absolute inset-0 opacity-[0.035] dark:opacity-[0.055]"
            style="background-image: linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px); background-size: 42px 42px;"></div>
        </div>

        <section class="relative w-full max-w-xl">
          <header class="mb-6 flex items-center justify-center gap-3 sm:justify-start">
            <span class="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white shadow-lg shadow-emerald-900/15">
              <CalendarDays class="size-6" :stroke-width="1.8" aria-hidden="true" />
            </span>
            <span>
              <span class="block text-sm font-extrabold tracking-[0.18em] text-emerald-800 dark:text-emerald-300">AI SCHEDULING</span>
              <span class="mt-0.5 block text-xs font-medium tracking-wide text-slate-500 dark:text-slate-400">SMART SCHOOL MANAGEMENT</span>
            </span>
          </header>

          <div class="overflow-hidden rounded-[2rem] border border-white/80 bg-white/90 p-7 shadow-[0_24px_80px_-32px_rgba(15,70,52,0.28)] backdrop-blur-xl sm:p-10 dark:border-slate-700/80 dark:bg-[#111c2e]/90 dark:shadow-[0_24px_80px_-32px_rgba(0,0,0,0.8)]">
            <div class="flex flex-col items-center text-center">
              <div class="relative mb-7 grid size-24 place-items-center">
                <span class="absolute inset-0 rounded-[2rem] border border-emerald-200 dark:border-emerald-900/80"></span>
                <span class="absolute inset-1 rounded-[1.7rem] border-2 border-dashed border-emerald-300/80 dark:border-emerald-800/80 animate-[spin_18s_linear_infinite]"></span>
                <span class="grid size-[4.25rem] place-items-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <Sparkles class="size-8" :stroke-width="1.7" aria-hidden="true" />
                </span>
                <span class="absolute -right-1 -top-1 size-3 rounded-full border-2 border-white bg-emerald-500 dark:border-[#111c2e]"></span>
              </div>

              <p class="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-300">SYSTEM INITIALIZATION</p>
              <h1 class="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">กำลังเตรียมพื้นที่ทำงาน</h1>
              <p class="mt-3 max-w-md text-sm leading-7 text-slate-600 sm:text-base dark:text-slate-300">
                กำลังตรวจสอบการเชื่อมต่อและเตรียมระบบจัดตารางสอน โปรดรอสักครู่
              </p>

              <div class="mt-8 w-full max-w-sm">
                <div class="mb-2 flex items-center justify-between text-xs font-semibold">
                  <span class="inline-flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                    <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
                    กำลังเชื่อมต่อเซิร์ฟเวอร์
                  </span>
                  <span class="text-slate-400 dark:text-slate-500">Please wait</span>
                </div>
                <div class="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar"
                  aria-label="กำลังเชื่อมต่อเซิร์ฟเวอร์" aria-valuetext="กำลังเชื่อมต่อ">
                  <div class="loading-indicator h-full w-1/3 rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500"></div>
                </div>
                <p class="mt-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                  การเชื่อมต่อครั้งแรกหลังเซิร์ฟเวอร์พักการทำงาน อาจใช้เวลาประมาณ 30 วินาที
                </p>
              </div>
            </div>

            <div class="mt-8 grid gap-3 border-t border-slate-100 pt-6 sm:grid-cols-3 dark:border-slate-700/80">
              <div class="flex items-center justify-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <ShieldCheck class="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ตรวจสอบข้อมูล
              </div>
              <div class="flex items-center justify-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <CalendarDays class="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                จัดตารางอัตโนมัติ
              </div>
              <div class="flex items-center justify-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <FileDown class="size-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ส่งออกผลลัพธ์
              </div>
            </div>
          </div>

          <p class="mt-6 text-center text-xs font-medium tracking-wide text-slate-400 dark:text-slate-500">
            AI SCHEDULING SYSTEM <span class="mx-1">·</span> SMARTER SCHOOL WORKFLOW
          </p>
        </section>
      </main>
    </RouterView>
  </div>
</template>

<script setup>
import { CalendarDays, FileDown, LoaderCircle, ShieldCheck, Sparkles } from '@lucide/vue'
import { watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { routeAssetFailed } from './router'
import { locale, translateText } from './lib/preferences'
import PreferencesMenu from './components/PreferencesMenu.vue'

const route = useRoute()
watchEffect(() => {
  const title = route.path === '/register' ? 'สมัครสมาชิก'
    : route.path === '/forgot-password' ? 'ลืมรหัสผ่าน' : route.meta.title
  document.title = title ? translateText(title) + ' · AI Scheduling' : 'AI Scheduling'
})
const reloadPage = () => window.location.reload()
</script>

<style scoped>
.loading-indicator {
  animation: loading-sweep 1.7s ease-in-out infinite;
}
@keyframes loading-sweep {
  0% { transform: translateX(-120%); }
  55% { transform: translateX(190%); }
  100% { transform: translateX(330%); }
}
@media (prefers-reduced-motion: reduce) {
  .loading-indicator { animation: none; width: 100%; opacity: 0.55; }
}
</style>
