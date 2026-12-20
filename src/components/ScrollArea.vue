<template>
  <!-- A scrolling box without a browser scrollbar: faint shadows on edges with more content, and a chevron while more is below.
       Use it in place of a div with overflow: auto; its class and padding work as on that div. -->
  <div ref="box" :class="['scroll-area', { 'more-up': up, 'more-down': down }]" @scroll.passive="measure">
    <div class="sa-edge sa-top" aria-hidden="true" />
    <slot />
    <div class="sa-edge sa-bottom" aria-hidden="true">
      <svg class="sa-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUpdated, onUnmounted } from 'vue'

const box = ref<HTMLElement>()
const up = ref(false)
const down = ref(false)

function measure() {
  const el = box.value
  if (!el) return
  up.value = el.scrollTop > 4
  down.value = el.scrollTop + el.clientHeight < el.scrollHeight - 4
}

// Content can grow after mounting (data loading, a <details> opening): watch the box and its children
const observer = new ResizeObserver(measure)
const watchAll = () => {
  observer.disconnect()
  observer.observe(box.value!)
  for (const child of box.value!.children) observer.observe(child)
}
onMounted(watchAll)
onUpdated(watchAll)
onUnmounted(() => observer.disconnect())

defineExpose({ box })
</script>

<style scoped>
/* Vertical only: content wider than the box is clipped, never scrolled sideways */
.scroll-area {
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-width: none;
  overscroll-behavior: contain;
}

.scroll-area::-webkit-scrollbar {
  display: none;
}

/* Zero-height strips that stick to the top and bottom edge; they carry the shadows and the chevron */
.sa-edge {
  position: sticky;
  height: 0;
  z-index: 5;
  pointer-events: none;
  grid-column: 1 / -1;
}

.sa-top { top: 0; }
.sa-bottom { bottom: 0; }

.sa-edge::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 10px;
  opacity: 0;
  transition: opacity 0.2s;
}

.sa-top::before { top: 0; background: linear-gradient(rgba(0, 0, 0, 0.1), transparent); }
.sa-bottom::before { bottom: 0; background: linear-gradient(transparent, rgba(0, 0, 0, 0.1)); }
.more-up .sa-top::before,
.more-down .sa-bottom::before { opacity: 1; }

.sa-chevron {
  position: absolute;
  left: 50%;
  bottom: 6px;
  width: 26px;
  height: 26px;
  margin-left: -13px;
  padding: 3px;
  border-radius: 50%;
  background: var(--color-white);
  color: var(--color-gray-light);
  box-shadow: var(--shadow-base);
  opacity: 0;
  transition: opacity 0.2s;
}

.more-down .sa-chevron { opacity: 1; }
</style>
