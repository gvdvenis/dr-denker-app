<template>
  <Teleport to="body">
    <div class="sheet-backdrop" @click.self="emit('close')">
      <section class="sheet" role="dialog" aria-modal="true" :aria-label="title">
        <header>
          <h2>{{ title }}</h2>
          <button class="close-btn" @click="emit('close')" :aria-label="$t('pwa.close')">✕</button>
        </header>
        <slot />
      </section>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { useEscape } from '../composables/useEscape'
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
useEscape(() => emit('close'))
</script>

<style scoped>
.sheet-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: var(--bg-sheet-backdrop);
}

.sheet {
  width: 100%;
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  background: var(--color-surface);
  color: var(--color-dark);
  border-radius: 18px 18px 0 0;
  padding: 0 18px calc(18px + env(safe-area-inset-bottom));
  box-shadow: var(--shadow-lg);
  outline: 1px solid var(--color-outline);
  outline-offset: -1px;
}

header {
  display: flex;
  align-items: center;
  padding: 8px 0 4px;
}

h2 {
  flex: 1;
  margin: 0;
  font-size: var(--font-size-lg, 18px);
}

.close-btn {
  width: 44px;
  height: 44px;
  margin-right: -10px;
  border: none;
  background: none;
  color: var(--color-dark);
  font-size: 20px;
  cursor: pointer;
}

@media (min-width: 769px) {
  .sheet-backdrop { align-items: center; }
  .sheet { width: 400px; border-radius: 18px; padding-bottom: 18px; }
}
</style>
