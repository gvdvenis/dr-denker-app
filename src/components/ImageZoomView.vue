<template>
  <div class="zoom-view">
    <button class="close-btn" @click="goBack" :aria-label="$t('imageZoom.close')">
      ✕
    </button>

    <div
      class="zoom-container"
      ref="zoomElement"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @wheel.prevent="onWheel"
    >
      <!-- Previous/next slide in from the side; a thumbnail pick fades -->
      <TransitionGroup :name="slideDir ? (slideDir > 0 ? 'slide-next' : 'slide-prev') : 'image-fade'">
        <div :key="imageId" class="slide">
        <div class="image-wrapper" :style="wrapperStyle">
          <img
            draggable="false"
            :src="`/dr-denker-app/images/${imageId}.webp`"
            :alt="$t('imageZoom.zoomedPuzzlePiece', { imageId })"
            class="zoom-image"
          />
          <div class="badges">
            <!-- The answer as tiles; the highlighted-column letter on green -->
            <div v-if="existingAnswer" class="tiles">
              <span
                v-for="(ch, i) in existingAnswer"
                :key="i"
                :class="['tile', { key: i === solutionIndex }]"
              >{{ ch.toUpperCase() }}</span>
            </div>
            <div v-else-if="characterCount" class="badge-rounded badge-dark">
              {{ characterCount }}
            </div>
          </div>
        </div>
        </div>
      </TransitionGroup>

      <!-- Desktop only: subtle previous/next buttons on hover -->
      <button
        v-for="d in [-1, 1]"
        :key="d"
        :class="['nav-arrow', d < 0 ? 'prev' : 'next']"
        :aria-label="$t(d < 0 ? 'imageZoom.previous' : 'imageZoom.next')"
        @pointerdown.stop
        @click="step(d)"
      >{{ d < 0 ? '‹' : '›' }}</button>
    </div>

    <!-- The tips tab hangs from the top: at the bottom the Solution button covers it in landscape -->
    <TipsSheet ref="tipsSheet" :image-id="imageId" />

    <ThumbnailCarousel
      :current-image="imageId"
      :solved-images="solvedImages"
      :highlight-letters="highlightLetters"
      @select="changeImage"
    />

    <SolutionButton 
      :image-id="imageId"
      :expected-length="characterCount"
      :existing-answer="existingAnswer"
      :solution-index="solutionIndex"
      @submit="handleSolutionSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, onUnmounted, watch } from 'vue'
import ThumbnailCarousel from './ThumbnailCarousel.vue'
import SolutionButton from './SolutionButton.vue'
import TipsSheet from './TipsSheet.vue'
import { useEscape } from '../composables/useEscape'

interface Props {
  imageId: number
  characterCount?: number
  existingAnswer?: string
  solutionIndex?: number
  highlightLetters?: Record<number, string>
  solvedImages?: Set<number>
}

interface Emits {
  close: []
  changeImage: [imageId: number]
  submitSolution: [imageId: number, answer: string]
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()
const zoomElement = ref<HTMLDivElement>()
const tipsSheet = ref<InstanceType<typeof TipsSheet>>()

const IMAGE_COUNT = 40
const MAX_ZOOM = 5
const SWIPE_DISTANCE = 60
// At minimum zoom the picture stays above the floating solution pill
const PILL_SPACE = 72

const goBack = () => emit('close')

// Previous/next with wrap-around, like the looping thumbnail roll
const slideDir = ref(0)
const step = (d: number) => {
  slideDir.value = d
  emit('changeImage', ((props.imageId - 1 + d + IMAGE_COUNT) % IMAGE_COUNT) + 1)
}

const changeImage = (imageId: number) => {
  slideDir.value = 0
  emit('changeImage', imageId)
  reset()
}

const handleSolutionSubmit = (imageId: number, answer: string) => {
  emit('submitSolution', imageId, answer)
}

// --- Zoom and pan ---
// The square image is laid out at "contain" size (scale 1 = fits width or height),
// so it can never be zoomed out to float in black on all sides.
const box = reactive({ w: 0, h: 0 })
const k = ref(1)
const x = ref(0)
const y = ref(0)
const swipe = ref(0)
const dragging = ref(false)

const fitH = computed(() => Math.max(0, box.h - PILL_SPACE))
const base = computed(() => Math.min(box.w, fitH.value))
const left = computed(() => (box.w - base.value) / 2)
const top = computed(() => (fitH.value - base.value) / 2)

// Centre an axis that fits; otherwise keep the image edges at or beyond the view edges
const clampAxis = (v: number, size: number, offset: number, fit = size) => {
  const scaled = base.value * k.value
  return scaled <= fit ? (fit - scaled) / 2 - offset : Math.min(-offset, Math.max(size - scaled - offset, v))
}
const clamp = () => {
  x.value = clampAxis(x.value, box.w, left.value)
  y.value = clampAxis(y.value, box.h, top.value, fitH.value)
}
const reset = () => {
  k.value = 1
  clamp()
}

// Zoom to newK while keeping image point under (px, py) in place
const zoomAt = (px: number, py: number, newK: number, from = { k: k.value, x: x.value, y: y.value }) => {
  newK = Math.min(MAX_ZOOM, Math.max(1, newK))
  const u = (px - left.value - from.x) / from.k
  const v = (py - top.value - from.y) / from.k
  k.value = newK
  x.value = px - left.value - u * newK
  y.value = py - top.value - v * newK
  clamp()
}

const wrapperStyle = computed(() => ({
  left: left.value + 'px',
  top: top.value + 'px',
  width: base.value + 'px',
  height: base.value + 'px',
  transform: `translate(${x.value + swipe.value}px, ${y.value}px) scale(${k.value})`,
  transition: dragging.value ? 'none' : 'transform 0.25s ease',
}))

const local = (e: { clientX: number; clientY: number }) => {
  const r = zoomElement.value!.getBoundingClientRect()
  return { x: e.clientX - r.left, y: e.clientY - r.top }
}

// One pointer pans (or swipes at minimum zoom); two pointers pinch-zoom
const pointers = new Map<number, { x: number; y: number }>()
let start = { mx: 0, my: 0, dist: 0, k: 1, x: 0, y: 0 }
let moved = false
let lastTap = 0
let pillWasOpen = false
let downOnImage = false

const centre = () => {
  const p = [...pointers.values()]
  return p.length > 1
    ? { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, dist: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) }
    : { ...p[0], dist: 0 }
}
const snapshot = () => {
  const c = centre()
  start = { mx: c.x, my: c.y, dist: c.dist, k: k.value, x: x.value, y: y.value }
  swipe.value = 0
}

const onDown = (e: PointerEvent) => {
  if (e.button > 0) return
  zoomElement.value!.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, local(e))
  if (pointers.size === 1) {
    moved = false
    // A tap that only closes the answer pill should not also close the view
    pillWasOpen = document.activeElement instanceof HTMLInputElement
    downOnImage = !!(e.target as Element).closest('.image-wrapper')
  }
  dragging.value = true
  snapshot()
}

const onMove = (e: PointerEvent) => {
  if (!pointers.has(e.pointerId)) return
  pointers.set(e.pointerId, local(e))
  const c = centre()
  const dx = c.x - start.mx
  const dy = c.y - start.my
  if (Math.hypot(dx, dy) > 8) moved = true
  if (c.dist && start.dist) {
    zoomAt(start.mx, start.my, start.k * (c.dist / start.dist), start)
    x.value += dx
    y.value += dy
    clamp()
  } else if (k.value > 1) {
    x.value = start.x + dx
    y.value = start.y + dy
    clamp()
  } else {
    swipe.value = dx
  }
}

const onUp = (e: PointerEvent) => {
  if (!pointers.delete(e.pointerId)) return
  if (pointers.size) return snapshot()
  dragging.value = false
  if (Math.abs(swipe.value) > SWIPE_DISTANCE) step(swipe.value < 0 ? 1 : -1)
  swipe.value = 0
  if (moved) return
  // A tap beside the picture closes the view; a double tap on it toggles zoom
  if (!downOnImage) {
    if (!pillWasOpen) goBack()
    return
  }
  const now = Date.now()
  if (now - lastTap < 300) {
    const p = local(e)
    k.value > 1 ? reset() : zoomAt(p.x, p.y, 2.5)
    lastTap = 0
  } else lastTap = now
}

const onWheel = (e: WheelEvent) => {
  const p = local(e)
  zoomAt(p.x, p.y, k.value * Math.exp(-e.deltaY * 0.0015))
}

// Esc closes the view (or first the tips sheet on top of it, see useEscape); Backspace does the same, arrow keys browse.
// Inside the answer input keys only edit the answer.
useEscape(goBack)
const onKey = (e: KeyboardEvent) => {
  if (e.target instanceof HTMLInputElement) return
  // With the tips open, Backspace closes only the tips and the arrows stay put
  if (tipsSheet.value?.open) {
    if (e.key === 'Backspace') tipsSheet.value.open = false
    return
  }
  if (e.key === 'Backspace') goBack()
  else if (e.key === 'ArrowLeft') step(-1)
  else if (e.key === 'ArrowRight') step(1)
}

// The phone's back button closes the view: it gets its own history entry
let poppedByBack = false
const onPop = () => {
  poppedByBack = true
  goBack()
}

let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    box.w = entry.contentRect.width
    box.h = entry.contentRect.height
    clamp()
  })
  observer.observe(zoomElement.value!)
  window.addEventListener('keydown', onKey)
  history.pushState({ zoomView: true }, '')
  window.addEventListener('popstate', onPop)
})

onUnmounted(() => {
  observer?.disconnect()
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('popstate', onPop)
  // Closed some other way (✕, Esc, tap): drop the entry so Back doesn't land on a dead state
  if (!poppedByBack && history.state?.zoomView) history.back()
})

watch(() => props.imageId, reset)
</script>

<style scoped>
.zoom-view {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  /* Same as the thumbnail strip, so the view reads as one surface */
  background: var(--bg-zoom);
  display: flex;
  flex-direction: column;
  z-index: 1000;
}

/* Plain white cross on the dark view */
.close-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 48px;
  height: 48px;
  background: transparent;
  color: var(--color-white);
  border: none;
  font-size: 28px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.85;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8);
  transition: opacity 0.2s, transform 0.2s;
  z-index: 1001;
}

.close-btn:hover {
  opacity: 1;
  transform: scale(1.1);
}

.zoom-container {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  position: relative;
  touch-action: none;
}

.image-fade-enter-active,
.image-fade-leave-active {
  transition: opacity 0.3s ease;
  position: absolute;
}

.image-fade-enter-from {
  opacity: 0;
}

.image-fade-leave-to {
  opacity: 0;
}

.image-fade-leave-active {
  position: absolute;
}

.slide {
  position: absolute;
  inset: 0;
}

/* The old picture leaves from wherever the finger let go (its inline swipe offset stays) */
.slide-next-enter-active, .slide-next-leave-active,
.slide-prev-enter-active, .slide-prev-leave-active {
  transition: transform 0.4s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.slide-next-enter-from, .slide-prev-leave-to { transform: translateX(100%); }
.slide-next-leave-to, .slide-prev-enter-from { transform: translateX(-100%); }

.image-wrapper {
  position: absolute;
  transform-origin: 0 0;
  cursor: grab;
}

.image-wrapper:active {
  cursor: grabbing;
}

.zoom-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  user-select: none;
}

.nav-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 44px;
  height: 64px;
  border: none;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.35);
  color: #fff;
  font-size: 40px;
  line-height: 1;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.2s;
  z-index: 20;
}
.nav-arrow.prev { left: 12px; }
.nav-arrow.next { right: 12px; }
@media (hover: hover) {
  .zoom-container:hover .nav-arrow { opacity: 0.55; }
  .zoom-container .nav-arrow:hover { opacity: 0.95; }
}
@media (hover: none) {
  .nav-arrow { display: none; }
}

.badges {
  position: absolute;
  bottom: min(0.85vw, 0.85vh);
  left: min(0.85vw, 0.85vh);
  z-index: 10;
  pointer-events: none;
  font-size: min(3.4vw, 4vh);
}

.tiles {
  display: flex;
  gap: 3px;
  font-size: clamp(11px, 1.9vw, 18px);
}
.tile {
  width: 1.5em;
  height: 1.7em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--color-tile);
  border: 1px solid var(--color-tile-line);
  border-radius: 4px;
  color: var(--color-dark);
  font-weight: 800;
}
.tile.key {
  background: var(--color-tile-key);
  border-color: var(--color-tile-key);
  color: var(--color-tile-key-text);
}

.badges .badge-rounded {
  border-radius: 999em;
  font-size: inherit;
  min-width: 1.5em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

</style>
