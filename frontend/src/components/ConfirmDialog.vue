<script setup>
import { onBeforeUnmount, ref, useId } from 'vue'

const dialog = ref(null)
const titleId = useId()
const messageId = useId()
const options = ref(null)
let resolveConfirmation

function ask(values) {
  if (!dialog.value || dialog.value.open) return Promise.resolve(false)
  options.value = values
  dialog.value.showModal()
  return new Promise((resolve) => {
    resolveConfirmation = resolve
  })
}

function finish(confirmed) {
  const resolve = resolveConfirmation
  resolveConfirmation = undefined
  dialog.value?.close()
  resolve?.(confirmed)
}

onBeforeUnmount(() => finish(false))
defineExpose({ ask })
</script>

<template>
  <dialog ref="dialog" :aria-labelledby="titleId" :aria-describedby="messageId"
    class="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-slate-200 bg-white p-0 shadow-xl backdrop:bg-slate-950/50"
    @cancel.prevent="finish(false)" @click.self="finish(false)">
    <div class="space-y-3 p-5 sm:p-6">
      <h2 :id="titleId" class="text-lg font-bold">{{ options?.title }}</h2>
      <p :id="messageId" class="text-sm text-slate-600">{{ options?.message }}</p>
      <div class="flex flex-wrap justify-end gap-2 pt-3">
        <button type="button" autofocus class="workflow-secondary" @click="finish(false)">ยกเลิก</button>
        <button type="button" class="workflow-primary" :class="{ 'bg-red-700 hover:bg-red-800': options?.danger }"
          @click="finish(true)">{{ options?.confirmText }}</button>
      </div>
    </div>
  </dialog>
</template>
