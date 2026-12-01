<template>
  <RouterView v-slot="{ Component }">
    <component :is="Component" v-if="Component" />
    <p v-else role="status" class="p-6 text-center text-slate-600">
      กำลังเชื่อมต่อเซิร์ฟเวอร์ ครั้งแรกอาจใช้เวลาประมาณ 30 วินาที
    </p>
  </RouterView>
</template>
