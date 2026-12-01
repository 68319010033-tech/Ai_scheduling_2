<script setup>
import { ref } from 'vue'
import { Save } from '@lucide/vue'

const props = defineProps({
  label: { type: String, required: true },
  save: { type: Function, required: true }, // รับชื่อ คืน id ที่บันทึกสำเร็จ
  currentId: { type: String, default: '' },
})
const name = ref('')
const busy = ref(false)
const error = ref('')
const saved = ref(null) // { id, name }

async function submit() {
  const value = name.value.trim()
  if (!value || busy.value) return
  busy.value = true
  error.value = ''
  saved.value = null
  try {
    saved.value = { id: await props.save(value), name: value }
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="flex w-full flex-wrap items-end gap-3" @submit.prevent="submit">
    <label class="min-w-56 flex-1 text-sm font-semibold">
      {{ label }}
      <input v-model="name" type="text" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal text-slate-900" />
    </label>
    <button type="submit" :disabled="busy || !name.trim()"
      class="flex items-center gap-2 rounded-lg bg-primary-700 px-4 py-2 font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40">
      <Save class="size-4" aria-hidden="true" /> {{ busy ? 'กำลังบันทึก…' : 'บันทึก' }}
    </button>
    <p v-if="saved && saved.id === currentId" role="status" class="w-full text-green-800">บันทึก “{{ saved.name }}” แล้ว</p>
    <p v-if="error" role="alert" class="w-full text-red-700">{{ error }}</p>
  </form>
</template>