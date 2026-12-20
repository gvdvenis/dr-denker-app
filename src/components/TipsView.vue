<template>
  <div class="tips-view">
    <header>
      <h2>{{ $t('tips.pageTitle') }}</h2>
      <button class="close-btn" :aria-label="$t('tips.close')" @click="$emit('close')">✕</button>
    </header>

    <div class="tips-content">
      <p v-if="isLoading && !tips.length" class="muted">{{ $t('tips.loading') }}</p>
      <details v-for="n in 40" :key="n" :class="{ empty: !tipsByPuzzle[n] }">
        <summary>
          <img :src="`/dr-denker-app/images/${n}.webp`" alt="" />
          <span class="name">{{ $t('tips.puzzle', { n }) }}</span>
          <span class="muted">{{ $t('tips.count', tipsByPuzzle[n]?.length ?? 0) }}</span>
          <button class="go-btn" @click.prevent="$emit('selectImage', n)">{{ $t('tips.goTo') }} →</button>
        </summary>
        <TipThreads v-if="tipsByPuzzle[n]" :tips="tipsByPuzzle[n]" />
      </details>
      <a class="forum-link" :href="FORUM_URL" target="_blank" rel="noopener">{{ $t('tips.wholeForum') }} ↗</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import TipThreads from './TipThreads.vue'
import { useForumTips } from '../composables/useForumTips'
import { FORUM_URL } from '../edition'

defineEmits<{ close: []; selectImage: [imageId: number] }>()

const { tips, isLoading, loadTips, tipsByPuzzle } = useForumTips()
onMounted(loadTips)
</script>

<style scoped>
.tips-view {
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  flex-direction: column;
  background: var(--color-bg-light);
  color: var(--color-dark);
}

header {
  display: flex;
  align-items: center;
  padding: 6px 8px 6px 16px;
  background: var(--color-white);
  box-shadow: var(--shadow-sm);
}
h2 { flex: 1; margin: 0; font-size: var(--font-size-base); }

.close-btn {
  width: 44px;
  height: 44px;
  border: none;
  background: none;
  color: var(--color-dark);
  font-size: 22px;
  cursor: pointer;
}

.tips-content {
  flex: 1;
  overflow: auto;
  padding: 12px 12px calc(24px + env(safe-area-inset-bottom));
  width: 100%;
  max-width: 800px;
  margin: 0 auto;
}

details { background: var(--color-white); border-radius: var(--radius-lg); margin-bottom: 6px; padding: 0 12px; }
details.empty { opacity: 0.55; }
details[open] { padding-bottom: 4px; }
summary { display: flex; align-items: center; gap: 10px; padding: 8px 0; cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary img { width: 40px; height: 40px; border-radius: var(--radius-sm); object-fit: cover; }
.name { font-weight: 700; }
summary .muted { flex: 1; }
.muted { color: var(--color-gray-light); }

.go-btn {
  border: none;
  border-radius: var(--radius-pill);
  padding: 4px 12px;
  background: var(--color-success);
  color: var(--color-white);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.forum-link { display: block; margin-top: 12px; color: var(--color-info-dark); }
</style>
