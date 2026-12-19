<template>
  <div class="puzzle-grid">
    <button class="crossword-fab" @click="openCrossword" :aria-label="$t('puzzleGrid.openCrossword')">
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="3" width="18" height="18" rx="2"/>
        <line x1="9" y1="3" x2="9" y2="21"/>
        <line x1="15" y1="3" x2="15" y2="21"/>
        <line x1="3" y1="9" x2="21" y2="9"/>
        <line x1="3" y1="15" x2="21" y2="15"/>
      </svg>
    </button>

    <button class="crossword-fab story-fab" @click="emit('openStory')" :aria-label="$t('puzzleGrid.openStory')" :title="$t('puzzleGrid.openStory')">
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/>
        <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>
      </svg>
    </button>
    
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

.crossword-fab {
  position: fixed;
  top: 1.25rem;
  right: 1.25rem;
  width: 3.5rem;
  height: 3.5rem;
  background: var(--color-info);
  color: var(--color-white);
  border: none;
  border-radius: var(--radius-circle);
  cursor: pointer;
  box-shadow: var(--shadow-info);
  transition: var(--transition-all);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
}

@media (hover: hover) and (pointer: fine) {
  .crossword-fab:hover {
    background: var(--color-info-dark);
    box-shadow: var(--shadow-info-hover);
    transform: translateY(-0.125rem) scale(1.05);
  }
}

/* Story button: same look as the crossword button, stacked below it */
.crossword-fab.story-fab {
  top: 5.5rem;
}

.crossword-fab svg {
  width: 1.75rem;
  height: 1.75rem;
}

.grid-container {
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
  background: var(--color-white);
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

/* Highlighted-column letter: white disc, dark green letter, green ring */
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
  background: #fff;
  color: #1b5e20;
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
    background: white;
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
    background: white;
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
