import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import i18n from './locales'

// Chrome can offer installation before the app mounts: keep the event for InstallPrompt.vue
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  window.__installPrompt = e
  window.dispatchEvent(new Event('installprompt-ready'))
})

const app = createApp(App)
app.use(i18n)
const vm = app.mount('#app')

// Register service worker with update detection
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // A worker already in control means this is an update, not the first install
    const hadController = !!navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hadController) vm.$refs?.updateToast?.show()
    })

    navigator.serviceWorker.register('/dr-denker-app/sw.js').then(registration => {
      // The browser only checks for a new version on page load; an installed app can stay open for days
      const checkForUpdate = () => registration.update().catch(() => {})
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate()
      })
      setInterval(checkForUpdate, 60 * 60 * 1000)
    }).catch(error => {
      console.log('Service worker registration failed:', error)
    })
  })
}

