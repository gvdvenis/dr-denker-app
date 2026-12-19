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

// Fade out the splash from index.html, after at least 2.5 s since the page started
const splash = document.getElementById('splash')
if (splash) {
  setTimeout(() => {
    splash.classList.add('hide')
    setTimeout(() => splash.remove(), 600)
  }, Math.max(0, 2500 - performance.now()))
}

const showUpdateToast = () => vm.$refs?.updateToast?.show()

// A new release is detected by comparing this build's id with the server's version.json.
// Service-worker events alone miss it in an installed app: the new worker often takes over
// during startup, before this code listens.
const checkVersion = async () => {
  try {
    const res = await fetch('/dr-denker-app/version.json', { cache: 'no-store' })
    if (res.ok && (await res.json()).build !== __BUILD_ID__) showUpdateToast()
  } catch { /* offline: try again later */ }
}

if ('serviceWorker' in navigator) {
  // A worker already in control means this is an update, not the first install
  const hadController = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) showUpdateToast()
  })

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/dr-denker-app/sw.js').then(registration => {
      // The browser only checks for a new version on page load; an installed app can stay open for days
      const checkForUpdate = () => { registration.update().catch(() => {}); checkVersion() }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate()
      })
      setInterval(checkForUpdate, 60 * 60 * 1000)
      checkVersion()
    }).catch(error => {
      console.log('Service worker registration failed:', error)
    })
  })
}

