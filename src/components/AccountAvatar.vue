<template>
  <!-- Account button, top right. Sits in the top bar; floats as a bubble while the bar is hidden -->
  <button :class="['account-avatar', { floating, out: !emoji }]" :aria-label="$t('account.open')" :title="$t('account.open')">
    <span v-if="emoji" class="emoji">{{ emoji }}</span>
    <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
    <span v-if="emoji" :class="['dot', status]" />
  </button>
</template>

<script setup lang="ts">
// status: ok = synced, sync = sending, off = offline. No emoji = not signed in (grey outline, no dot).
withDefaults(defineProps<{ floating?: boolean; emoji?: string; status?: 'ok' | 'sync' | 'off' }>(), { status: 'ok' })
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
  background: var(--color-white);
  box-shadow: var(--shadow-base);
}

.account-avatar.out {
  border-color: var(--color-gray-lighter);
  background: var(--color-white);
  color: var(--color-gray-light);
}

.account-avatar svg {
  width: 60%;
  height: 60%;
}

.emoji {
  font-size: 19px;
  line-height: 1;
}

.floating .emoji {
  font-size: 23px;
}

.dot {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  border: 2px solid var(--color-white);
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
