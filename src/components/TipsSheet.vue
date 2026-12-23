<template>
  <!-- The sheet waits above the screen; its tab hangs from its bottom edge into view and moves with it.
       Tap the tab, or drag it down, and the puzzle's forum tips slide down full-screen. -->
  <div :class="['tips-sheet', { closed: !open && !dragging }]" :style="sheetStyle">
    <div class="sheet-body" :inert="!open">
      <header @pointerdown="dragStart" @pointermove="dragMove" @pointerup="dragEnd" @pointercancel="dragEnd">
        <span class="grip" />
        <h2>{{ $t('tips.title', { imageId }) }}</h2>
        <button class="close-btn" :aria-label="$t('tips.close')" @click="open = false">✕</button>
      </header>

      <ScrollArea class="tips-list">
        <TipThreads v-if="puzzleTips.length" :key="imageId" :tips="puzzleTips" />
        <p v-else class="muted">{{ isLoading ? $t('tips.loading') : $t('tips.none') }}</p>
      </ScrollArea>

      <footer>
        <a class="ask-btn" :href="FORUM_URL + '#respond'" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
          <span>{{ $t('tips.ask') }}</span>
        </a>
        <small class="muted">{{ $t('tips.askNote', { imageId }) }}</small>
      </footer>
    </div>

    <button
      class="tips-tab"
      :aria-label="$t('tips.open')"
      @click="onTabClick"
      @pointerdown="dragStart"
      @pointermove="dragMove"
      @pointerup="dragEnd"
      @pointercancel="dragEnd"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
      {{ $t('tips.count', puzzleTips.length) }}
      <span class="grip" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import TipThreads from './TipThreads.vue'
import ScrollArea from './ScrollArea.vue'
import { useEscape } from '../composables/useEscape'
import { useForumTips } from '../composables/useForumTips'
import { track } from '../composables/useTelemetry'
import { FORUM_URL } from '../edition'

const props = defineProps<{ imageId: number }>()

const { isLoading, loadTips, tipsByPuzzle } = useForumTips()
const puzzleTips = computed(() => tipsByPuzzle.value[props.imageId] ?? [])
onMounted(loadTips)

// A click (tap, mouse, Enter) on the tab opens the sheet. Dragging the tab down or the header up moves
// the sheet with the finger; past SNAP px it slides the rest of the way, otherwise back.
const SNAP = 80
const open = ref(false)
useEscape(() => (open.value = false), open)
watch(open, v => v && track('feature', 'puzzletips'))
const dragging = ref(false)
const moved = ref(false)
const drag = ref(0) // px moved in the opening (closed) or closing (open) direction
let startY = 0
let fromTab = false

const dragStart = (e: PointerEvent) => {
  if ((e.target as Element).closest('.close-btn')) return
  ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  startY = e.clientY
  fromTab = (e.currentTarget as Element).classList.contains('tips-tab')
  moved.value = false
  dragging.value = true
}
const dragMove = (e: PointerEvent) => {
  if (!dragging.value) return
  const dy = open.value ? startY - e.clientY : e.clientY - startY
  if (Math.abs(dy) > 6) moved.value = true
  drag.value = Math.max(0, dy)
}
let justDragged = false
const dragEnd = () => {
  if (!dragging.value) return
  // Only a drag on the tab is followed by a click on the tab
  justDragged = fromTab && moved.value
  if (moved.value && drag.value > SNAP) setOpen(!open.value)
  dragging.value = false
  drag.value = 0
}
// The click that follows a drag was the drag itself, not a tap
const onTabClick = () => {
  if (justDragged) justDragged = false
  else setOpen(true)
}
const setOpen = (value: boolean) => {
  open.value = value
  if (value) loadTips()
}

// Closed, the sheet waits just above the screen; while dragged it (and its tab) follow the finger
const sheetStyle = computed(() => {
  if (!dragging.value || !moved.value) return { transform: open.value ? 'none' : 'translateY(-100%)' }
  const y = open.value ? -drag.value : Math.min(0, drag.value - window.innerHeight)
  return { transform: `translateY(${y}px)`, transition: 'none' }
})

defineExpose({ open })
</script>

<style scoped>
.tips-tab {
  position: absolute;
  left: 50%;
  top: 100%;
  visibility: visible; /* also while the closed sheet is hidden */
  pointer-events: auto;
  transform: translateX(-50%);
  height: calc(30px + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) 16px 0;
  display: flex;
  align-items: center;
  gap: 6px;
  border: none;
  border-radius: 0 0 12px 12px;
  background: var(--color-white);
  color: var(--color-dark);
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
  cursor: grab;
  touch-action: none;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
}

.grip { display: inline-block; width: 28px; height: 4px; border-radius: 2px; background: var(--color-gray-lighter); }

.tips-sheet {
  position: fixed;
  inset: 0;
  z-index: 1002;
  display: flex;
  flex-direction: column;
  background: var(--color-white);
  color: var(--color-dark);
  transition: transform 0.3s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.tips-sheet.closed { pointer-events: none; visibility: hidden; transition: transform 0.3s cubic-bezier(0.22, 0.61, 0.36, 1), visibility 0s 0.3s; }

.sheet-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.tips-sheet header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px 8px 16px;
  border-bottom: 1px solid var(--color-gray-lightest);
  touch-action: none;
  cursor: grab;
}
.tips-sheet h2 { flex: 1; margin: 0; font-size: var(--font-size-base); }

.close-btn {
  width: 44px;
  height: 44px;
  border: none;
  background: none;
  color: var(--color-dark);
  font-size: 22px;
  cursor: pointer;
}

.tips-list { flex: 1; min-height: 0; padding: 0 16px; }
.muted { color: var(--color-gray-light); }

.tips-sheet footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 16px calc(12px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--color-gray-lightest);
  text-align: center;
}

/* Same look as the Solution button */
.ask-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 48px;
  padding: 0 22px;
  border-radius: 24px;
  background: var(--color-white);
  color: var(--color-success-dark, #2e7d32);
  border: 2px solid var(--color-success);
  font-weight: 700;
  text-decoration: none;
  box-shadow: var(--shadow-sm);
}
</style>
