<template>
  <div class="zoom-view">
    <button class="close-btn" @click="goBack" :aria-label="$t('imageZoom.close')">
      ✕
    </button>

    <div class="zoom-container" ref="zoomElement">
      <TransitionGroup name="image-fade">
        <div :key="imageId" class="image-wrapper">
          <img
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
      </TransitionGroup>
    </div>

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
      @submit="handleSolutionSubmit"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue'
import panzoom from 'panzoom'
import ThumbnailCarousel from './ThumbnailCarousel.vue'
import SolutionButton from './SolutionButton.vue'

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
const isZoomed = ref(false)
let zoomInstance: any = null

const goBack = () => {
  emit('close')
}

const changeImage = (imageId: number) => {
  const isSameImage = props.imageId === imageId
  emit('changeImage', imageId)
  
  // If clicking the same image, manually reset since watch won't trigger
  if (isSameImage) {
    setTimeout(() => {
      resetZoom()
    }, 100)
  }
}

const handleSolutionSubmit = (imageId: number, answer: string) => {
  emit('submitSolution', imageId, answer)
}

const resetZoom = () => {
  if (zoomInstance) {
    zoomInstance.moveTo(0, 0)
    zoomInstance.zoomAbs(0, 0, 1)
    isZoomed.value = false
  }
}

const initPanzoom = () => {
  if (zoomInstance) {
    zoomInstance.dispose()
  }
  
  if (zoomElement.value) {
    const wrapper = zoomElement.value.querySelector('.image-wrapper') as HTMLElement
    if (wrapper) {
      zoomInstance = panzoom(wrapper, {
        maxZoom: 5,
        minZoom: 1,
        smoothScroll: false,
        zoomDoubleClickSpeed: 1.5,
        bounds: true,
        boundsPadding: 0.3,
      })
    }
  }
}

onMounted(() => {
  initPanzoom()
})

onUnmounted(() => {
  if (zoomInstance) {
    zoomInstance.dispose()
  }
})

watch(() => props.imageId, () => {
  // Wait for the new image to render, then reinitialize panzoom
  setTimeout(() => {
    initPanzoom()
  }, 350) // Wait for transition to complete (300ms) + buffer
})
</script>

<style scoped>
.zoom-view {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: #000;
  display: flex;
  flex-direction: column;
  z-index: 1000;
}

/* Plain white cross on the black view */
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
  /* keep the picture clear of the solution pill that floats above the roll */
  padding-bottom: 72px;
  position: relative;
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

.image-wrapper {
  position: relative;
  display: inline-block;
  cursor: grab;
}

.image-wrapper:active {
  cursor: grabbing;
}

.zoom-image {
  /* scale small source images up to the same size as larger ones */
  width: min(800px, 80vw, 80vh);
  max-width: 80vw;
  max-height: 80vh;
  object-fit: contain;
  display: block;
  aspect-ratio: 1;
}

.zoom-image:active {
  cursor: grabbing;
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
  background: #fff;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  color: var(--color-dark);
  font-weight: 800;
}
.tile.key {
  background: var(--color-success);
  border-color: var(--color-success);
  color: #fff;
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
