<template>
  <Transition name="toast-slide">
    <div v-if="offline" class="offline-toast" role="status">
      <svg class="toast-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
        <line x1="2" y1="2" x2="22" y2="22"/>
        <path d="M8.5 16.5a5 5 0 0 1 7 0"/>
        <path d="M2 8.82a15 15 0 0 1 4.17-2.65"/>
        <path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/>
        <path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/>
        <path d="M5 13a10 10 0 0 1 5.24-2.76"/>
        <line x1="12" y1="20" x2="12.01" y2="20"/>
      </svg>
      <span class="toast-message"><strong>{{ $t('offline.title') }}</strong> {{ $t('offline.message') }}</span>
      <button class="toast-close" @click="offline = false" :aria-label="$t('pwa.close')">✕</button>
    </div>
  </Transition>
</template>

<script setup>
import { offline } from '../composables/useOnline'
</script>

<style scoped>
/* Just below the top bar, clear of full-screen views' ✕ and of the controls at the bottom */
.offline-toast {
  position: fixed;
  top: calc(env(safe-area-inset-top) + var(--top-bar-height) + 8px);
  left: 50%;
  transform: translateX(-50%);
  background: var(--color-dark);
  color: var(--color-white);
  padding: var(--spacing-md) var(--spacing-2xl);
  border-radius: var(--radius-pill);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  gap: var(--spacing-sm);
  z-index: 9999;
  font-size: var(--font-size-base);
  max-width: calc(100% - 32px);
}

.toast-icon {
  flex-shrink: 0;
}

.toast-close {
  background: transparent;
  border: none;
  color: var(--color-white);
  font-size: 20px;
  cursor: pointer;
  padding: 0;
  margin-left: var(--spacing-sm);
  opacity: 0.8;
}

.toast-close:hover {
  opacity: 1;
}

.toast-slide-enter-active {
  transition: all 0.4s cubic-bezier(0.68, -0.55, 0.265, 1.55);
}

.toast-slide-leave-active {
  transition: all 0.3s ease;
}

.toast-slide-enter-from,
.toast-slide-leave-to {
  opacity: 0;
  transform: translate(-50%, -20px);
}

@media (max-width: 640px) {
  .offline-toast {
    left: 16px;
    right: 16px;
    transform: none;
  }

  .toast-slide-enter-from,
  .toast-slide-leave-to {
    transform: translateY(-20px);
  }
}
</style>
