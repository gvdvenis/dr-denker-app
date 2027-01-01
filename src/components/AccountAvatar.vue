<template>
  <!-- Account button, top right. Sits in the top bar; floats as a bubble while the bar is hidden -->
  <button :class="['account-avatar', { floating, out: !user }]" :aria-label="$t('account.open')" :title="$t('account.open')">
    <span v-if="user && profile.name && !floating" class="name">{{ profile.name }}</span>
    <img v-if="user && profile.photo" class="photo" :src="profile.photo" alt="" />
    <span v-else-if="user" class="emoji">{{ profile.emoji }}</span>
    <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
    <span :class="['dot', state]" />
  </button>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { offline } from '../composables/useOnline'
import { user, profile, sending } from '../composables/useSync'

// Dot: green = online (and synced, once signed in), blinking blue = sending, orange = offline.
// Signed out: grey outline, but the dot still shows the connection.
defineProps<{ floating?: boolean }>()

const browserOffline = ref(!navigator.onLine)
const update = () => (browserOffline.value = !navigator.onLine)
onMounted(() => { addEventListener('online', update); addEventListener('offline', update) })
onUnmounted(() => { removeEventListener('online', update); removeEventListener('offline', update) })
// offline: a live request (tips, sync) failed; browserOffline: the device itself has no network
const state = computed(() => (offline.value || browserOffline.value ? 'off' : sending.value ? 'sync' : 'ok'))
</script>

<style scoped>
.account-avatar {
  position: fixed;
  top: calc((var(--top-bar-height) - 34px) / 2);
  right: 12px;
  z-index: 101;
  width: 34px;
  height: 34px;
  padding: 0;
  border-radius: 50%;
  border: 2px solid var(--color-success);
  background: var(--color-success-light-bg);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.25s ease;
}

.account-avatar.floating {
  top: 10px;
  width: 42px;
  height: 42px;
  background: var(--color-surface);
  box-shadow: var(--shadow-base);
}

.account-avatar.out {
  border-color: var(--color-gray-lighter);
  background: var(--color-surface);
  color: var(--color-gray-light);
}

.account-avatar svg {
  width: 60%;
  height: 60%;
}

.photo {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
}

.emoji {
  font-size: 19px;
  line-height: 1;
}

.floating .emoji {
  font-size: 23px;
}

/* Name beside the avatar: wide screens only, and not while floating */
.name {
  display: none;
  position: absolute;
  right: calc(100% + 10px);
  white-space: nowrap;
  font-size: var(--font-size-sm);
  font-weight: 600;
  color: var(--color-dark);
}

@media (min-width: 769px) {
  .name { display: block; }
}

.dot {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 2px solid var(--color-surface);
  background: var(--color-success);
}

.dot.sync {
  background: var(--color-info);
  animation: blink 1s infinite;
}

.dot.off {
  background: #ff9800;
}

@keyframes blink {
  50% { opacity: 0.3; }
}
</style>
