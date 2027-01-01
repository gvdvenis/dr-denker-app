<template>
  <div class="tips-view">
    <header>
      <h2>{{ $t('tips.pageTitle') }}</h2>
      <button class="close-btn" :aria-label="$t('tips.close')" @click="$emit('close')">✕</button>
    </header>

    <ScrollArea class="tips-content">
      <p v-if="isLoading && !tips.length" class="muted">{{ $t('tips.loading') }}</p>
      <details v-for="n in 40" :key="n" :class="{ empty: !tipsByPuzzle[n] }">
        <summary>
          <img :src="`/dr-denker-app/images/${n}.webp`" alt="" />
          <span class="name">{{ $t('tips.puzzle', { n }) }}</span>
          <span class="muted">{{ $t('tips.count', tipsByPuzzle[n]?.length ?? 0) }}</span>
          <button class="go-btn" @click.prevent="$emit('selectImage', n)" :aria-label="$t('tips.openPuzzle', { n })" :title="$t('tips.openPuzzle', { n })">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z"/></svg>
          </button>
        </summary>
        <TipThreads v-if="tipsByPuzzle[n]" :tips="tipsByPuzzle[n]" />
      </details>
      <a class="forum-link" :href="FORUM_URL" target="_blank" rel="noopener">{{ $t('tips.wholeForum') }} ↗</a>
    </ScrollArea>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue'
import TipThreads from './TipThreads.vue'
import ScrollArea from './ScrollArea.vue'
import { useEscape } from '../composables/useEscape'
import { useForumTips } from '../composables/useForumTips'
import { FORUM_URL } from '../edition'

const emit = defineEmits<{ close: []; selectImage: [imageId: number] }>()
useEscape(() => emit('close'))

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
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
  /* Above the list, so its shadow falls over the tips instead of under them */
  position: relative;
  z-index: 6;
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

/* Full width, so the scroll shadows span the page; the side padding keeps the list at most 776 px wide */
.tips-content {
  flex: 1;
  padding: 12px max(12px, calc((100% - 776px) / 2)) calc(24px + env(safe-area-inset-bottom));
}

/* The header casts its own shadow already */
.tips-content :deep(.sa-top) { display: none; }

details { background: var(--color-surface); border-radius: var(--radius-lg); margin-bottom: 6px; padding: 0 12px; }
details.empty { opacity: 0.55; }
:root[data-theme="dark"] details.empty { opacity: 0.85; } /* still readable */
details[open] { padding-bottom: 4px; }
summary { display: flex; align-items: center; gap: 10px; padding: 8px 0; cursor: pointer; list-style: none; }
summary::-webkit-details-marker { display: none; }
summary img { width: 40px; height: 40px; border-radius: var(--radius-sm); object-fit: cover; }
.name { font-weight: 700; }
summary .muted { flex: 1; }
.muted { color: var(--color-gray-light); }

/* Quiet round button: opens the puzzle itself (not the forum post) */
.go-btn {
  flex: none;
  width: 36px;
  height: 36px;
  padding: 0;
  display: grid;
  place-items: center;
  border: 1.5px solid var(--color-gray-lighter);
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-link);
  cursor: pointer;
}

.go-btn svg { width: 18px; height: 18px; }

@media (hover: hover) and (pointer: fine) {
  .go-btn:hover { border-color: var(--color-info); background: var(--color-hover); }
}

.forum-link { display: block; margin-top: 12px; color: var(--color-link); }
</style>
