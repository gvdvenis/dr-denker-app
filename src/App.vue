<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PuzzleGrid from './components/PuzzleGrid.vue'
import ImageZoomView from './components/ImageZoomView.vue'
import CrosswordView from './components/CrosswordView.vue'
import StoryView from './components/StoryView.vue'
import TipsView from './components/TipsView.vue'
import UpdateToast from './components/UpdateToast.vue'
import OfflineToast from './components/OfflineToast.vue'
import InstallPrompt from './components/InstallPrompt.vue'
import AccountMenu from './components/AccountMenu.vue'
import SignInSheet from './components/SignInSheet.vue'
import NameSheet from './components/NameSheet.vue'
import SyncHint from './components/SyncHint.vue'
import WhatsNewSheet from './components/WhatsNewSheet.vue'
import AboutSheet from './components/AboutSheet.vue'
import { startSync, pushAnswer, profile, pendingSignIn } from './composables/useSync'
import { usePuzzleData } from './composables/usePuzzleData'
import { useLocalStorage } from './composables/useLocalStorage'
import { track, trackOpen } from './composables/useTelemetry'

const { locale, t } = useI18n()

const showZoom = ref(false)
const selectedImageId = ref(1)
const showCrossword = ref(false)
const showStory = ref(false)
const showTips = ref(false)
const showAccount = ref(false)
const showSignIn = ref(false)
const showName = ref(false)
const showAbout = ref(false)
const whatsNew = ref(null)

// A new account picks its name right after signing in
const signedIn = () => {
  showSignIn.value = false
  track('feature', 'signin')
  if (!profile.value.picked) showName.value = true
}

// Load puzzle data and solutions
const { puzzleData, loadPuzzleData, getPuzzleAnswer } = usePuzzleData()
const { solutions, loadSolutions, saveSolution } = useLocalStorage()

// Sync language to HTML attributes
watch(locale, (newLocale) => {
  document.documentElement.setAttribute('lang', newLocale)
  document.getElementById('app-title').textContent = t('meta.title')
  document.getElementById('app-description').setAttribute('content', t('meta.description'))
}, { immediate: true })

// Computed properties
const characterCounts = computed(() => {
  return puzzleData.value.map(p => p.answerLength)
})

const solvedImages = computed(() => {
  return new Set(solutions.value.keys())
})

const solutionsMap = computed(() => {
  const map = {}
  solutions.value.forEach((solution, imageId) => {
    map[imageId] = solution.answer
  })
  return map
})

// The letter of each answer that sits in the highlighted column of the answer sheet
const highlightLetters = computed(() => {
  const map = {}
  solutions.value.forEach((solution, imageId) => {
    const index = getPuzzleAnswer(imageId)?.solutionIndex
    const letter = index !== undefined ? solution.answer[index] : undefined
    if (letter) map[imageId] = letter.toUpperCase()
  })
  return map
})

const currentImageCharacterCount = computed(() => {
  const puzzle = getPuzzleAnswer(selectedImageId.value)
  return puzzle?.answerLength
})

const currentImageExistingAnswer = computed(() => {
  const solution = solutions.value.get(selectedImageId.value)
  return solution?.answer
})

// Event handlers
const openZoom = (imageId) => {
  selectedImageId.value = imageId
  showZoom.value = true
}

const closeZoom = () => {
  showZoom.value = false
}

const openCrossword = () => {
  showCrossword.value = true
}

const closeCrossword = () => {
  showCrossword.value = false
}

const handleSolutionSubmit = (imageId, answer) => {
  if (answer) track('answer', imageId)
  saveSolution(imageId, answer)
  pushAnswer(imageId)
}

// Anonymous usage counters (README.md, Privacy)
watch([showZoom, selectedImageId], ([open, id]) => open && track('puzzle', id))
for (const [shown, name] of [[showTips, 'tips'], [showCrossword, 'crossword'], [showStory, 'story']]) watch(shown, v => v && track('feature', name))
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && trackOpen())
window.addEventListener('appinstalled', () => track('feature', 'install'))

// Initialize on mount
onMounted(async () => {
  trackOpen()
  await loadPuzzleData()
  loadSolutions()
  startSync()
  // The e-mail's button may have replaced this app's window mid sign-in (Android): continue it
  if (pendingSignIn()) showSignIn.value = true
})
</script>

<template>
  <PuzzleGrid 
    :character-counts="characterCounts"
    :solved-images="solvedImages"
    :solutions="solutionsMap"
    :highlight-letters="highlightLetters"    @select-image="openZoom"
    @open-crossword="openCrossword"
    @open-story="showStory = true"
    @open-tips="showTips = true"
    @open-account="showAccount = true"
  />

  <SyncHint @sign-in="showSignIn = true" />
  <AccountMenu v-if="showAccount" @close="showAccount = false"
    @sign-in="showAccount = false; showSignIn = true" @pick-name="showAccount = false; showName = true"
    @whats-new="showAccount = false; whatsNew.show(); track('feature', 'whatsnew')" @about="showAccount = false; showAbout = true" />
  <SignInSheet v-if="showSignIn" @close="showSignIn = false" @done="signedIn" />
  <NameSheet v-if="showName" @close="showName = false" />
  
  <Transition name="zoom-fade">
    <ImageZoomView 
      v-if="showZoom"
      :image-id="selectedImageId"
      :character-count="currentImageCharacterCount"
      :existing-answer="currentImageExistingAnswer"
      :solution-index="getPuzzleAnswer(selectedImageId)?.solutionIndex"
      :highlight-letters="highlightLetters"
      :solved-images="solvedImages"
      @close="closeZoom"
      @change-image="selectedImageId = $event"
      @submit-solution="handleSolutionSubmit"
    />
  </Transition>
  
  <Transition name="zoom-fade">
    <CrosswordView
      v-if="showCrossword"
      :puzzle-data="puzzleData"
      :solutions="solutions"
      @close="closeCrossword"
    />
  </Transition>
  
  <Transition name="zoom-fade">
    <TipsView v-if="showTips" @close="showTips = false" @select-image="showTips = false; openZoom($event)" />
  </Transition>

  <Transition name="zoom-fade">
    <StoryView v-if="showStory" @close="showStory = false" />
  </Transition>

  <InstallPrompt />

  <!-- Toast for PWA updates -->
  <UpdateToast ref="updateToast" />
  <OfflineToast />
  <WhatsNewSheet ref="whatsNew" />
  <AboutSheet v-if="showAbout" @close="showAbout = false" @story="showAbout = false; showStory = true" />
</template>

<style>
/* Transition for zoom view */
.zoom-fade-enter-active {
  transition: opacity 0.3s ease;
}

.zoom-fade-leave-active {
  transition: opacity 0.2s ease;
}

.zoom-fade-enter-from,
.zoom-fade-leave-to {
  opacity: 0;
}
</style>
