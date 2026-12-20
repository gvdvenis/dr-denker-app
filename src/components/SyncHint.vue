<template>
  <!-- One-time hint after the update: points at the avatar, where sign-in lives -->
  <Transition name="hint">
    <div v-if="show" class="sync-hint" role="status">
      <span>{{ $t('account.hint') }}</span>
      <button class="go" @click="dismiss(); emit('signIn')">{{ $t('account.signIn') }}</button>
      <button class="x" @click="dismiss" :aria-label="$t('pwa.close')">✕</button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { user } from '../composables/useSync'

const emit = defineEmits<{ signIn: [] }>()
const KEY = 'dr-denker-sync-hint-seen'
const seen = ref(!!localStorage.getItem(KEY))
const show = computed(() => !seen.value && !user.value)
const dismiss = () => { seen.value = true; localStorage.setItem(KEY, '1') }
</script>

<style scoped>
.sync-hint {
  position: fixed;
  top: calc(var(--top-bar-height) + 8px);
  right: 8px;
  z-index: 102;
  max-width: min(300px, calc(100vw - 16px));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  padding: 12px 12px 12px 14px;
  background: var(--color-dark);
  color: var(--color-white);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  font-size: var(--font-size-sm);
  line-height: 1.4;
}

/* Arrow up to the avatar */
.sync-hint::before {
  content: '';
  position: absolute;
  top: -6px;
  right: 18px;
  width: 12px;
  height: 12px;
  background: var(--color-dark);
  transform: rotate(45deg);
}

.sync-hint span { flex: 1 1 100%; }

.go {
  border: none;
  border-radius: var(--radius-pill);
  background: var(--color-info);
  color: var(--color-white);
  font: inherit;
  font-weight: 700;
  padding: 6px 14px;
  cursor: pointer;
}

.x {
  position: absolute;
  top: 4px;
  right: 4px;
  border: none;
  background: none;
  color: var(--color-white);
  opacity: 0.7;
  cursor: pointer;
  padding: 4px 6px;
}

.sync-hint span { padding-right: 18px; }

.hint-enter-active, .hint-leave-active { transition: opacity 0.2s; }
.hint-enter-from, .hint-leave-to { opacity: 0; }
</style>
