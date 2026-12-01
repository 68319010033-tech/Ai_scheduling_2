import { createRouter, createWebHistory } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import { isMock } from '../lib/api'
import { useAuthStore } from '../stores/auth'

const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: '/login', name: 'login', component: () => import('../views/LoginView.vue'), meta: { public: true, title: 'เข้าสู่ระบบ' } },
        { path: '/reset-password', name: 'reset-password', component: () => import('../views/ResetPasswordView.vue'), meta: { public: true, title: 'ตั้งรหัสผ่านใหม่' } },
        {
            path: '/',
            component: AppShell,
            children: [
                { path: '/register', component: () => import('../views/RegisterView.vue') },
                { path: '/forgot-password', component: () => import('../views/ForgotPasswordView.vue') },
                { path: '/reset-password', component: () => import('../views/ResetPasswordView.vue') },
                { path: '', component: () => import('../views/HomeView.vue'), meta: { title: 'หน้าหลัก' } },
                { path: 'upload', component: () => import('../views/UploadView.vue'), meta: { title: 'นำเข้าข้อมูล' } },
                { path: 'validate', component: () => import('../views/ValidateView.vue'), meta: { title: 'ตรวจสอบข้อมูล' } },
                { path: 'generate', component: () => import('../views/GenerateView.vue'), meta: { title: 'จัดตารางสอน' } },
                { path: 'timetable', component: () => import('../views/TimetableView.vue'), meta: { title: 'ตารางสอน' } },
                { path: 'export', name: 'export', component: () => import('../views/ExportView.vue'), meta: { title: 'ส่งออกผลลัพธ์' } },
            ],
        },
    ],
})

router.beforeEach(async (to) => {
    if (isMock || to.meta.public) return true
    const user = await useAuthStore().ensure()
    return user ? true : { name: 'login', query: { redirect: to.fullPath } }
})

// session หมดอายุระหว่างใช้งาน
window.addEventListener('auth:expired', () => {
    const to = router.currentRoute.value
    if (to.meta.public || !to.matched.length) return
    useAuthStore().expire()
    router.push({ name: 'login', query: { redirect: to.fullPath } })
})

export default router