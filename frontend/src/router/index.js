import { createRouter, createWebHistory } from 'vue-router'
import AppShell from '../components/AppShell.vue'

const placeholder = () => import('../views/PlaceholderView.vue')

export default createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: AppShell,
      children: [
        { path: '', component: () => import('../views/HomeView.vue'), meta: { title: 'หน้าหลัก' } },
        { path: 'upload', component: () => import('../views/UploadView.vue'), meta: { title: 'นำเข้าข้อมูล' } },
         { path: 'validate', component: () => import('../views/ValidateView.vue'), meta: { title: 'ตรวจสอบข้อมูล' } },
        { path: 'generate', component: () => import('../views/GenerateView.vue'), meta: { title: 'จัดตารางสอน' } },
        { path: 'timetable', component: () => import('../views/TimetableView.vue'), meta: { title: 'ตารางสอน' } },
        { path: '/export', name: 'export', component: () => import('../views/ExportView.vue') },
      ],
    },
  ],
})