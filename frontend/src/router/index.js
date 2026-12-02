import { ref } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import AppShell from '../components/AppShell.vue'
import { isMock } from '../lib/api'
import { useAuthStore } from '../stores/auth'
import { useDatasetStore } from '../stores/dataset'

const authPage = () => import('../views/LoginView.vue')

const router = createRouter({
    history: createWebHistory(),
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) return savedPosition
        if (to.hash) return { el: to.hash }
        if (to.path !== from.path) return { top: 0 }
    },
    routes: [
        { path: '/login', name: 'login', component: authPage, meta: { public: true, title: 'เข้าสู่ระบบ' } },
        { path: '/register', name: 'register', component: authPage, meta: { public: true, title: 'สมัครสมาชิก' } },
        { path: '/forgot-password', name: 'forgot-password', component: authPage, meta: { public: true, title: 'ลืมรหัสผ่าน' } },
        { path: '/reset-password', name: 'reset-password', component: () => import('../views/ResetPasswordView.vue'), meta: { public: true, title: 'ตั้งรหัสผ่านใหม่' } },
        {
            path: '/',
            component: AppShell,
            meta: { preferencesInDrawer: true },
            children: [
                { path: '', component: () => import('../views/HomeView.vue'), meta: { title: 'หน้าหลัก' } },
                { path: 'upload', component: () => import('../views/UploadView.vue'), meta: { title: 'นำเข้าข้อมูล' } },
                { path: 'validate', component: () => import('../views/ValidateView.vue'), meta: { title: 'ตรวจสอบข้อมูล' } },
                { path: 'generate', component: () => import('../views/GenerateView.vue'), meta: { title: 'จัดตารางสอน' } },
                { path: 'timetable', component: () => import('../views/TimetableView.vue'), meta: { title: 'ตารางสอน' } },
                { path: 'export', name: 'export', component: () => import('../views/ExportView.vue'), meta: { title: 'ส่งออกผลลัพธ์' } },
                { path: 'guide', name: 'guide', component: () => import('../views/GuideView.vue'), meta: { title: 'คู่มือการใช้งาน' } },
            ],
        },
    ],
})

export const routeAssetFailed = ref(false)

router.onError((error) => {
    if (/dynamically imported module|importing a module script|loading chunk|unable to preload css|failed to load module script/i.test(error.message)) {
        routeAssetFailed.value = true
    } else {
        console.error(error)
    }
})
router.afterEach((_to, _from, failure) => {
    if (!failure) routeAssetFailed.value = false
})

router.beforeEach(async (to) => {
    if (isMock || to.meta.public) return true
    const auth = useAuthStore()
    const login = { name: 'login', query: { redirect: to.fullPath } }
    if (!await auth.ensure()) return login
    try {
        await useDatasetStore().restoreActiveDataset()
    } catch (error) {
        if (error.status !== 401) throw error
        auth.expire()
        return login
    }
    return auth.user ? true : login
})

// session หมดอายุระหว่างใช้งาน
window.addEventListener('auth:expired', () => {
    const to = router.currentRoute.value
    if (to.meta.public || !to.matched.length) return
    useAuthStore().expire()
    router.push({ name: 'login', query: { redirect: to.fullPath } })
})

export default router