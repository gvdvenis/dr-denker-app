<template>
  <div class="story-overlay" @click.self="$emit('close')">
    <div class="story-container">
      <div class="story-header">
        <h2>{{ $t('story.title') }}</h2>
        <button class="close-btn" @click="$emit('close')" :aria-label="$t('story.close')">✕</button>
      </div>

      <ScrollArea class="story-content">
        <article v-if="html" class="newspaper" lang="nl" v-html="html" />
        <p v-else-if="failed" class="story-error">{{ $t('story.loadError') }}</p>
      </ScrollArea>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { EDITION } from '../edition'
import ScrollArea from './ScrollArea.vue'
import { useEscape } from '../composables/useEscape'

const emit = defineEmits<{ close: [] }>()
useEscape(() => emit('close'))

const html = ref('')
const failed = ref(false)

// The story lives in public/story-{EDITION}.html (one source, also readable on its own); show its <main> here
onMounted(async () => {
  try {
    const res = await fetch(`/dr-denker-app/story-${EDITION}.html`)
    if (!res.ok) throw new Error(res.statusText)
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html')
    html.value = doc.querySelector('main')?.innerHTML ?? ''
    failed.value = !html.value
  } catch {
    failed.value = true
  }
})
</script>

<style scoped>
.story-overlay {
  position: fixed;
  inset: 0;
  background: var(--bg-overlay-dark);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 3000;
  padding: 20px;
}

.story-container {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  outline: 1px solid var(--color-outline);
  outline-offset: -1px;
  max-width: 1200px;
  max-height: 90vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.story-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 8px 6px 16px;
  border-bottom: 1px solid var(--color-gray-lightest);
  background: var(--color-bar);
}

.story-header h2 {
  margin: 0;
  font-size: var(--font-size-base);
  color: var(--color-dark);
}

/* Plain cross in the header */
.close-btn {
  width: 40px;
  height: 40px;
  background: transparent;
  color: var(--color-gray);
  border: none;
  border-radius: 50%;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
  transition: var(--transition-all);
}

.close-btn:hover {
  color: var(--color-dark);
  background: var(--color-gray-lightest);
}

.story-content {
  flex: 1;
  background: var(--story-paper);
}

.story-error {
  padding: 2rem;
  text-align: center;
  color: #1d1b18;
}

/* Newspaper look: light paper with dark ink, also in the dark look */
.newspaper {
  max-width: 1050px;
  margin: 0 auto;
  padding: 1.75rem 2rem 2.5rem;
  color: #1d1b18;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 1.02rem;
  line-height: 1.55;
  column-count: 3;
  column-gap: 2rem;
  column-rule: 1px solid var(--story-rule);
}

.newspaper :deep(.kicker) {
  column-span: all;
  margin: 0;
  padding: 0.4rem 0;
  border-top: 3px double #1d1b18;
  border-bottom: 1px solid #1d1b18;
  text-align: center;
  font: 700 0.78rem/1.2 system-ui, sans-serif;
  letter-spacing: 0.25em;
  text-transform: uppercase;
}

.newspaper :deep(h1) {
  column-span: all;
  margin: 1rem 0 0.6rem;
  text-align: center;
  font-size: clamp(2rem, 5vw, 3.4rem);
  line-height: 1.05;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.newspaper :deep(.lead) {
  column-span: all;
  margin: 0 auto 1.25rem;
  max-width: 46rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid #1d1b18;
  text-align: center;
  font-style: italic;
  font-size: 1.12rem;
}

.newspaper :deep(p) {
  margin: 0 0 0.6rem;
  text-align: justify;
  hyphens: auto;
}

.newspaper :deep(p.indent) {
  text-indent: 1.2em;
}

.newspaper :deep(.lead + p::first-letter) {
  float: left;
  font-size: 3.6rem;
  line-height: 0.85;
  padding: 0.25rem 0.4rem 0 0;
  font-weight: 700;
}

.newspaper :deep(h2) {
  margin: 1rem 0 0.35rem;
  font: 700 0.85rem/1.3 Georgia, serif;
  font-variant: small-caps;
  letter-spacing: 0.08em;
  text-transform: lowercase;
  break-after: avoid;
}

.newspaper :deep(.info) {
  column-span: all;
  margin-top: 1.5rem;
  padding: 1rem 1.25rem;
  border: 1px solid #1d1b18;
  box-shadow: 4px 4px 0 var(--story-rule);
  background: var(--story-info);
  font-family: system-ui, sans-serif;
  font-size: 0.92rem;
  columns: 2;
  column-gap: 2rem;
}

.newspaper :deep(.info h2) {
  font: 700 1.05rem/1.3 Georgia, serif;
  font-variant: normal;
  text-transform: none;
  letter-spacing: 0;
  margin-top: 0;
}

.newspaper :deep(.info p) {
  text-align: left;
}

.newspaper :deep(.info ul) {
  margin: 0 0 0.6rem;
  padding-left: 1.1rem;
}

.newspaper :deep(.info a) {
  color: inherit;
}

/* The standalone page's own back link isn't needed in the popup */
.newspaper :deep(.back) {
  display: none;
}

@media (max-width: 1000px) {
  .newspaper {
    column-count: 2;
  }
}

@media (max-width: 768px) {
  .story-overlay {
    padding: 0;
  }

  .story-container {
    border-radius: 0;
    outline: none;
    max-height: 100vh;
    height: 100%;
  }

  .newspaper {
    column-count: 1;
    padding: 1.25rem 1rem 2rem;
  }

  .newspaper :deep(.info) {
    columns: 1;
  }
}
</style>
