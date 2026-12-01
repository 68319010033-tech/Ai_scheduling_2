<script setup>
import { locale } from "../lib/preferences"
import ConfirmDialog from './ConfirmDialog.vue'
import { onMounted, ref, watch } from 'vue'

const props = defineProps({
  title: { type: String, required: true },
  load: { type: Function, required: true }, // คืนรายการ { id, name, updatedAt }
  open: { type: Function, required: true },
  remove: { type: Function, default: null },
  refreshKey: { type: Number, default: 0 },
})
const items = ref([])
const selected = ref('')
const busy = ref(false)
const error = ref('')

async function run(action) {
  busy.value = true
  error.value = ''
  try {
    await action()
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
async function refresh() {
  items.value = await props.load()
  if (!items.value.some((i) => i.id === selected.value)) selected.value = ''
}
const confirmation = ref(null)
async function onRemove() {
  const item = items.value.find((i) => i.id === selected.value)
  if (!item || !await confirmation.value.ask({
    title: 'ลบรายการที่บันทึกไว้',
    message: `ลบ “${item.name}” ออกจากรายการที่บันทึกไว้?`,
    confirmText: 'ลบรายการ',
    danger: true,
  })) return
  run(async () => {
    await props.remove(item.id)
    await refresh()
  })
}
const when = (v) => (v ? new Date(v).toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' }) : '')

onMounted(() => run(refresh))
watch(() => props.refreshKey, () => run(refresh))
</script>

<template>
  <div v-if="items.length || error" class="w-full text-slate-900">
    <div v-if="items.length" class="flex flex-wrap items-end gap-3">
      <label class="min-w-56 flex-1 text-sm font-semibold">
        {{ title }}
        <select v-model="selected" class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal">
          <option value="">— เลือกรายการ —</option>
          <option v-for="i in items" :key="i.id" :value="i.id">{{ i.name }} · {{ when(i.updatedAt) }}</option>
        </select>
      </label>
      <button type="button" :disabled="!selected || busy" @click="run(() => open(selected))"
        class="rounded-lg border border-primary-700 px-4 py-2 font-semibold text-primary-700 hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-40">
        เปิด
      </button>
      <button v-if="remove" type="button" :disabled="!selected || busy" @click="onRemove"
        class="rounded-lg border border-red-300 px-4 py-2 font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40">
        ลบ
      </button>
    </div>
    <ConfirmDialog ref="confirmation" />
    <p v-if="error" role="alert" class="mt-2 text-red-700">{{ error }}</p>
  </div>
</template>
