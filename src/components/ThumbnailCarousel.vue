<template>
  <div v-if="isVisible" class="thumbnail-carousel">
    <div class="carousel-wrapper">
      <swiper
        :slides-per-view="'auto'"
        :space-between="10"
        :centered-slides="true"
        :loop="true"
        :initial-slide="currentImage - 1"
        class="thumbnail-swiper"
        @swiper="onSwiper"
      >
        <swiper-slide
          v-for="index in 40"
          :key="index"
          @click="selectThumbnail(index)"
        >
          <div :class="['thumbnail-wrapper', { 'loop-start': index === 1 }]">
            <img
              :src="`/dr-denker-app/images/${index}.webp`"
              :alt="$t('thumbnail.alt', { index })"
              :class="['thumbnail', { active: index === currentImage }]"
            />
            <div class="badge-rounded badge-dark thumbnail-number">{{ index }}</div>
            <!-- The answer's letter in the highlighted column of the answer sheet -->
            <div v-if="highlightLetters[index]" class="thumbnail-letter">
              {{ highlightLetters[index] }}
            </div>
          </div>
        </swiper-slide>
      </swiper>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { Swiper, SwiperSlide } from 'swiper/vue'
import 'swiper/css'

interface Props {
  currentImage: number
  solvedImages?: Set<number>
  highlightLetters?: Record<number, string>
}

interface Emits {
  select: [imageId: number]
}

const props = withDefaults(defineProps<Props>(), {
  solvedImages: () => new Set(),
  highlightLetters: () => ({})
})
const emit = defineEmits<Emits>()

const isVisible = ref(true)
const swiperInstance = ref<any>(null)

const onSwiper = (swiper: any) => {
  swiperInstance.value = swiper
}

const selectThumbnail = (index: number) => {
  emit('select', index)
}

// Watch currentImage and center the carousel when it changes
watch(
  () => props.currentImage,
  (newImage) => {
    if (swiperInstance.value) {
      swiperInstance.value.slideToLoop(newImage - 1)
    }
  }
)

watch(
  () => isVisible.value,
  (newVal) => {
    if (!newVal) {
      setTimeout(() => {
        isVisible.value = true
      }, 5000)
    }
  }
)
</script>

<style scoped>
.thumbnail-carousel {
  position: relative;
  height: 130px;
  background: var(--bg-zoom);
  padding: 15px;
  border-top: 2px solid var(--color-zoom-line);
  flex-shrink: 0;
}

.carousel-wrapper {
  width: 100%;
  height: 100%;
}

.thumbnail-swiper {
  width: 100%;
  height: 100%;
}

.swiper-slide {
  width: auto !important;
}

.thumbnail-wrapper {
  position: relative;
  width: 96px;
  height: 96px;
  display: block;
}

.thumbnail {
  height: 96px;
  width: 96px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  opacity: 0.6;
  transition: var(--transition-fast);
  border: 2px solid transparent;
  display: block;
  aspect-ratio: 1;
}

/* Bar in the gap before #1 marks where the endless loop starts */
.loop-start::before {
  content: '';
  position: absolute;
  left: -7px;
  top: 0;
  bottom: 0;
  width: 4px;
  border-radius: 2px;
  background: var(--color-white);
}

.thumbnail-number {
  position: absolute;
  left: 4px;
  bottom: 4px;
  background: rgba(0, 0, 0, 0.75); /* on a picture: the same in both looks */
  pointer-events: none;
}

.thumbnail-letter {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #fff;
  color: #000;
  border: 2px solid var(--color-success);
  font-size: 1.05rem;
  font-weight: 800;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);
  pointer-events: none;
}

:root[data-theme="dark"] .thumbnail-letter {
  background: var(--color-surface);
  color: var(--color-success-darkest);
}

.thumbnail:hover {
  opacity: 1;
}

.thumbnail.active {
  opacity: 1;
  border-color: var(--color-success);
}

@media (max-width: 768px) {
  .thumbnail-carousel {
    height: 90px;
    padding: 10px;
  }

  .thumbnail-wrapper {
    width: 66px;
    height: 66px;
  }

  .thumbnail {
    height: 66px;
    width: 66px;
  }
  
  .thumbnail-checkmark {
    font-size: 2rem;
  }
}
</style>
