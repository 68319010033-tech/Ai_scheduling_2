<script setup>
import { useId } from 'vue'
import { Languages, Moon, Sun } from '@lucide/vue'
import { usePreferences } from '../lib/preferences'

defineProps({ embedded: Boolean })
const languageId = useId()

const { theme, locale, toggleTheme, setLocale } = usePreferences()
</script>

<template>
  <div class="preferences-menu flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1"
    :class="embedded ? 'w-fit' : 'fixed right-3 top-3 z-[60] shadow-lg shadow-slate-900/5 backdrop-blur sm:right-5 sm:top-4'"
    role="group" aria-label="การตั้งค่าหน้าตา">
    <button type="button"
      class="grid size-9 place-items-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-primary-700"
      :aria-label="theme === 'dark' ? 'เปลี่ยนเป็นโหมดสว่าง' : 'เปลี่ยนเป็นโหมดมืด'"
      :title="theme === 'dark' ? 'โหมดสว่าง' : 'โหมดมืด'"
      @click="toggleTheme">
      <Sun v-if="theme === 'dark'" class="size-5" aria-hidden="true" />
      <Moon v-else class="size-5" aria-hidden="true" />
    </button>
    <span class="mx-0.5 h-6 w-px bg-slate-200" aria-hidden="true"></span>
    <Languages class="ml-1 size-4 text-slate-500" aria-hidden="true" />
    <label class="sr-only" :for="languageId">ภาษา</label>
    <select :id="languageId" :value="locale" @change="setLocale($event.target.value)"
      class="h-9 max-w-28 cursor-pointer rounded-lg border-0 bg-transparent py-1 pl-1 pr-2 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-primary-200">
      <option data-no-translate lang="th" value="th">ไทย</option>
      <option data-no-translate lang="en" value="en">EN</option>
      <option data-no-translate lang="zh-CN" value="zh-CN">简体中文</option>
    </select>
  </div>
</template>
