import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import router from './router'
import { getAuthConfig } from './lib/api'
import { initPreferences, vLocalize } from './lib/preferences'

initPreferences()
getAuthConfig().catch(() => {})

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.directive('localize', vLocalize)
app.mount('#app')
