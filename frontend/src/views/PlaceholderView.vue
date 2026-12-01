<script setup>
import { useRoute } from 'vue-router'
const route = useRoute()
</script>

<template>
  <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <h1 class="text-2xl font-bold">{{ route.meta.title }}</h1>
    <p class="mt-2 text-slate-600">หน้านี้ยังไม่ได้พัฒนา</p>
  </section>
</template>