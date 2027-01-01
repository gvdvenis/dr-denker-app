<template>
  <div class="puzzle-grid">
    <!-- Top bar; slides away while scrolling down so it never sits on the pictures for long -->
    <header :class="['top-bar', { hidden: barHidden }]">
      <!-- Bound, so the build leaves the public path alone -->
      <img class="logo" :src="'/dr-denker-app/icons/icon-96x96.png'" alt="" />
      <h1>Dr. Denker {{ EDITION }}</h1>
    </header>

    <!-- Outside the bar, so it stays in view (floating) while the bar is hidden -->
    <AccountAvatar :floating="barHidden" @click="emit('openAccount')" />

    <!-- Floating toolbar: answer sheet with progress, story, tips -->
    <nav class="dock">
      <button class="dock-progress" @click="openCrossword" :aria-label="$t('puzzleGrid.openCrossword')" :title="$t('puzzleGrid.openCrossword')">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
          <line x1="9" y1="3" x2="9" y2="21"/>
          <line x1="15" y1="3" x2="15" y2="21"/>
          <line x1="3" y1="9" x2="21" y2="9"/>
          <line x1="3" y1="15" x2="21" y2="15"/>
        </svg>
        <span>{{ solvedImages.size }}/40</span>
      </button>
      <button class="dock-btn" @click="emit('openStory')" :aria-label="$t('puzzleGrid.openStory')" :title="$t('puzzleGrid.openStory')">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/>
          <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>
        </svg>
      </button>
      <button class="dock-btn" @click="emit('openTips')" :aria-label="$t('puzzleGrid.openTips')" :title="$t('puzzleGrid.openTips')">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
      </button>
    </nav>

    <div class="grid-container">
      <div
        v-for="index in 40"
        :key="index"
        :class="['grid-item', { solved: solvedImages.has(index) }]"
        @click="selectImage(index)"
      >
        <img
          :src="`/dr-denker-app/images/${index}.webp`"
          :alt="$t('puzzleGrid.puzzlePiece', { index })"
          class="puzzle-image"
        />
        <!-- The answer's letter in the highlighted column of the answer sheet -->
        <div v-if="highlightLetters[index]" class="key-letter">
          {{ highlightLetters[index] }}
        </div>
        <div class="badge-container">
          <div v-if="solutions[index]" class="badge-rounded answer-badge">
            {{ solutions[index] }}
          </div>
          <div v-else-if="characterCounts[index - 1]" class="badge-rounded badge-dark">
            {{ characterCounts[index - 1] }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { EDITION } from '../edition'
import AccountAvatar from './AccountAvatar.vue'
interface Props {
  characterCounts?: number[]
  highlightLetters?: Record<number, string>
  solvedImages?: Set<number>
  solutions?: Record<number, string>
}

interface Emits {
  selectImage: [imageId: number]
  openCrossword: []
  openStory: []
  openTips: []
  openAccount: []
}

const props = withDefaults(defineProps<Props>(), {
  characterCounts: () => [],
  solvedImages: () => new Set(),
  solutions: () => ({}),
  highlightLetters: () => ({})
})

const emit = defineEmits<Emits>()

const selectImage = (index: number) => {
  emit('selectImage', index)
}

const openCrossword = () => {
  emit('openCrossword')
}

// Hide the bar while scrolling down, show it again on any scroll up
const barHidden = ref(false)
let lastY = 0
const onScroll = () => {
  barHidden.value = scrollY > lastY && scrollY > 60
  lastY = scrollY
}
onMounted(() => addEventListener('scroll', onScroll, { passive: true }))
onUnmounted(() => removeEventListener('scroll', onScroll))
</script>

<style scoped>
/* Desktop: 5 columns × 8 rows */
.puzzle-grid {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  background: var(--color-bg-light);
  padding: 1.25rem 0.625rem;
  position: relative;
}

.top-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: var(--top-bar-height);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 58px 0 12px;
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
  z-index: 100;
  transition: transform 0.25s ease;
}

.top-bar.hidden {
  transform: translateY(-100%);
}

.logo {
  width: 30px;
  height: 30px;
  border-radius: 7px;
  margin-right: 6px;
}

.top-bar h1 {
  flex: 1;
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--color-dark);
}

/* Floating toolbar, bottom centre; above the iPhone home bar */
.dock {
  position: fixed;
  left: 50%;
  bottom: calc(14px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px;
  background: var(--color-surface);
  border-radius: var(--radius-pill);
  box-shadow: var(--shadow-md);
  outline: 1px solid var(--color-outline);
  outline-offset: -1px;
}

.dock-btn,
.dock-progress {
  height: 36px;
  border: none;
  background: none;
  color: var(--color-link);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dock-btn {
  width: 40px;
  border-radius: var(--radius-pill);
}

.dock-progress {
  gap: 6px;
  padding: 0 12px;
  border: 2px solid var(--color-success);
  border-radius: var(--radius-pill);
  color: var(--color-success-darkest);
  font-weight: var(--font-weight-bold);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
}

@media (hover: hover) and (pointer: fine) {
  .dock-btn:hover,
  .dock-progress:hover {
    background: var(--color-hover);
  }
}

.dock svg {
  width: 1.35rem;
  height: 1.35rem;
}

/* Wide screens: a larger toolbar with a light outline, so it stands out against the pictures */
@media (min-width: 769px) {
  .dock {
    gap: 6px;
    padding: 6px;
    border: 1px solid var(--color-gray-lighter);
    box-shadow: var(--shadow-lg);
  }

  .dock-btn,
  .dock-progress {
    height: 46px;
  }

  .dock-btn {
    width: 52px;
  }

  .dock-progress {
    padding: 0 16px;
    font-size: var(--font-size-base);
  }

  .dock svg {
    width: 1.7rem;
    height: 1.7rem;
  }
}

/* Room for the top bar above the first row */
.grid-container {
  margin-top: var(--top-bar-height);
  /* Room under the last row, so the floating toolbar never covers it */
  margin-bottom: var(--dock-clearance);
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0.5rem;
  width: 100%;
  max-width: 1200px;
}

.grid-item {
  position: relative;
  cursor: pointer;
  padding: 0.3rem;
  border-radius: 0.5rem;
  background: var(--color-surface);
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  font-size: clamp(10px, 1.5vw, 16px);
  overflow: visible;
}

@media (hover: hover) and (pointer: fine) {
  .grid-item {
    transition: var(--transition-all);
  }

  .grid-item:hover {
    transform: scale(1.05);
    box-shadow: var(--shadow-base);
  }

  .grid-item.solved .puzzle-image:hover {
    filter: blur(0);
  }
}

.grid-item.solved .puzzle-image {
  filter: blur(1.5px);
}

/* Dark look: pictures slightly dimmed, full brightness while the card is hovered. One filter replaces
   the other, so the blur of solved pictures is repeated here */
:root[data-theme="dark"] .puzzle-image {
  filter: brightness(0.84);
}

:root[data-theme="dark"] .grid-item.solved .puzzle-image {
  filter: blur(1.5px) brightness(0.84);
}

@media (hover: hover) and (pointer: fine) {
  :root[data-theme="dark"] .grid-item:hover .puzzle-image {
    filter: none;
  }

  :root[data-theme="dark"] .grid-item.solved:hover .puzzle-image {
    filter: blur(1.5px);
  }

  :root[data-theme="dark"] .grid-item.solved .puzzle-image:hover {
    filter: blur(0);
  }
}

.puzzle-image {
  width: 100%;
  flex: 1;
  display: block;
  aspect-ratio: 1;
}

/* Answer as a quiet dark badge */
.answer-badge {
  background: var(--bg-badge);
  letter-spacing: 0.04em;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Highlighted-column letter: disc in the surface colour, green letter, green ring */
.key-letter {
  position: absolute;
  top: 0.6em;
  right: 0.6em;
  width: 2em;
  height: 2em;
  z-index: 20;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--color-surface);
  color: var(--color-success-darkest);
  border: 2px solid var(--color-success);
  font-size: max(15px, 1.3em);
  font-weight: 800;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}

/* Thin green frame around answered puzzles */
.grid-item.solved {
  box-shadow: 0 0 0 2px var(--color-success);
}

.badge-container {
  margin-top: -0.5rem;
  display: flex;
  gap: 0.5rem;
  align-items: center;
  z-index: 10;
  flex-wrap: wrap;
}

/* Tablet: 5 columns × 8 rows, reduced padding */
@media (max-width: 1024px) {
  .puzzle-grid {
    padding: 15px 8px;
  }
  
  .grid-container {
    gap: 6px;
  }
}

/* Mobile landscape / narrower: 4 columns × 10 rows */
@media (max-width: 768px) and (min-width: 501px) {
  .puzzle-grid {
    padding: 0;
    background: var(--color-page-narrow);
  }
  
  .grid-container {
    grid-template-columns: repeat(4, 1fr);
    gap: 0.25rem;
    padding: 0.25rem;
  }
  
  .grid-item {
    border-radius: 0.25rem;
  }
}

/* Smaller screens: 2 columns × 20 rows */
@media (max-width: 500px) {
  .puzzle-grid {
    padding: 0;
    background: var(--color-page-narrow);
  }
  
  .grid-container {
    grid-template-columns: repeat(2, 1fr);
    gap: 0.25rem;
    padding: 0.25rem;
  }
  
  .grid-item {
    border-radius: 0.25rem;
  }
}
</style>
