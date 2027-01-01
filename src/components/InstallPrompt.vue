<template>
  <Transition name="install-slide">
    <div v-if="mode" class="install-banner" role="dialog" :aria-label="$t('install.title')">
      <img class="install-icon" :src="ICON" alt="" />
      <div class="install-text">
        <strong>{{ $t('install.title') }}</strong>
        <span v-if="mode === 'ios'">{{ $t('install.ios') }}</span>
        <span v-else-if="mode === 'manual'">{{ $t('install.manual') }}</span>
        <span v-else>{{ $t('install.prompt') }}</span>
      </div>
      <button v-if="mode === 'prompt'" class="install-btn" @click="install">{{ $t('install.button') }}</button>
      <button class="install-close" @click="dismiss" :aria-label="$t('pwa.close')">✕</button>
    </div>
  </Transition>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const DISMISSED_KEY = 'dr-denker-install-dismissed'
const ICON = '/dr-denker-app/icons/icon-96x96.png'
const mode = ref(null) // 'prompt' (Chrome/Edge/Samsung), 'ios' (Safari: manual steps), 'manual' (other browsers)

const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone
// The share link (?install) always shows the banner; otherwise only until the user closes it once
const viaShareLink = new URLSearchParams(location.search).has('install')
const wanted = !standalone && (viaShareLink || !localStorage.getItem(DISMISSED_KEY))
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const useDeferred = () => {
  if (wanted && window.__installPrompt) mode.value = 'prompt'
}

onMounted(() => {
  if (viaShareLink) history.replaceState(null, '', location.pathname) // keep the address clean
  if (!wanted) return
  if (isIos) { mode.value = 'ios'; return }
  useDeferred()
  window.addEventListener('installprompt-ready', useDeferred)
  // In-app browsers (e.g. WhatsApp) never offer the install prompt: explain the menu route instead
  if (viaShareLink) setTimeout(() => { if (!mode.value) mode.value = 'manual' }, 3000)
})

const install = async () => {
  const evt = window.__installPrompt
  window.__installPrompt = null
  mode.value = null
  if (!evt) return
  evt.prompt()
  await evt.userChoice
}

const dismiss = () => {
  localStorage.setItem(DISMISSED_KEY, '1')
  mode.value = null
}

window.addEventListener('appinstalled', () => { mode.value = null })
</script>

<style scoped>
.install-banner {
  position: fixed;
  left: 50%;
  bottom: calc(24px + var(--dock-clearance));
  transform: translateX(-50%);
  width: min(560px, calc(100% - 32px));
  display: flex;
  align-items: center;
  gap: var(--spacing-md);
  padding: var(--spacing-md) var(--spacing-lg);
  background: var(--color-surface);
  color: var(--color-dark);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  z-index: 2500;
}

.install-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  flex-shrink: 0;
}

.install-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: var(--font-size-sm);
  line-height: 1.35;
  flex: 1;
}

.install-text strong {
  font-size: var(--font-size-base);
}

.install-btn {
  background: var(--color-info);
  color: var(--color-white);
  border: none;
  border-radius: var(--radius-pill);
  padding: var(--spacing-sm) var(--spacing-lg);
  font-weight: var(--font-weight-bold);
  font-size: var(--font-size-base);
  cursor: pointer;
  white-space: nowrap;
}

.install-close {
  background: transparent;
  border: none;
  font-size: 20px;
  color: var(--color-gray);
  cursor: pointer;
  padding: 0;
}

.install-slide-enter-active,
.install-slide-leave-active {
  transition: all 0.3s ease;
}

.install-slide-enter-from,
.install-slide-leave-to {
  opacity: 0;
  transform: translate(-50%, 40px);
}
</style>
