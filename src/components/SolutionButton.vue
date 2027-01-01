<template>
  <div
    ref="root"
    :class="['solution-pill', { open, shake }]"
    @click="!open && openPill()"
  >
    <!-- Closed: just the button -->
    <button v-if="!open" class="pill-label" :aria-label="$t('solution.submitSolution')">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
      <span>{{ existingAnswer || $t('solution.buttonText') }}</span>
    </button>

    <!-- Open: input + check -->
    <template v-else>
      <label class="pill-field" @click="inputElement?.focus()">
        <input
          ref="inputElement"
          :value="solutionInput"
          @input="solutionInput = ($event.target as HTMLInputElement).value"
          type="text"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          :maxlength="expectedLength || undefined"
          :placeholder="expectedLength ? '' : $t('solution.placeholderUnknown')"
          :class="{ 'visually-hidden-input': expectedLength }"
          @keydown.enter.prevent="submitSolution"
          @keydown.esc.prevent="close"
        />
        <!-- One box per letter; the real input sits invisibly on top -->
        <span v-if="expectedLength" class="letter-boxes" aria-hidden="true">
          <span
            v-for="i in expectedLength"
            :key="i"
            :class="['letter-box', { filled: solutionInput[i - 1], cursor: i - 1 === solutionInput.length, key: i - 1 === solutionIndex }]"
          >{{ solutionInput[i - 1] || '' }}</span>
        </span>
      </label>
      <button class="pill-check" @click.stop="submitSolution" :aria-label="$t('solution.submit')">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </button>
    </template>

    <Transition name="msg">
      <div v-if="validationMessage" :class="['pill-message', validationClass]">{{ validationMessage }}</div>
    </Transition>
  </div>

</template>

<script setup lang="ts">
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

interface Props {
  imageId?: number
  expectedLength?: number
  existingAnswer?: string
  solutionIndex?: number // the letter that goes in the answer sheet's highlighted column
}

interface Emits {
  submit: [imageId: number, answer: string]
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const root = ref<HTMLElement>()
const open = ref(false)
const shake = ref(false)
const solutionInput = ref('')
const validationMessage = ref('')
const validationClass = ref('')
const inputElement = ref<HTMLInputElement>()

const openPill = () => {
  solutionInput.value = props.existingAnswer || ''
  validationMessage.value = ''
  open.value = true
  nextTick(() => inputElement.value?.focus())
}

const close = () => {
  open.value = false
  validationMessage.value = ''
}

// Tapping anywhere outside the pill turns it back into the button
const onPointerDown = (e: PointerEvent) => {
  if (open.value && root.value && !root.value.contains(e.target as Node)) close()
}
onMounted(() => document.addEventListener('pointerdown', onPointerDown, true))
onUnmounted(() => document.removeEventListener('pointerdown', onPointerDown, true))

const flash = (message: string, cls: string) => {
  validationMessage.value = message
  validationClass.value = cls
}

const submitSolution = () => {
  const trimmedInput = solutionInput.value.trim()

  // Empty input clears the saved answer
  if (!trimmedInput) {
    if (props.imageId) emit('submit', props.imageId, '')
    flash(t('solution.clearedSuccess'), 'success')
    setTimeout(close, 900)
    return
  }

  if (props.expectedLength && trimmedInput.length !== props.expectedLength) {
    flash(t('solution.validationError', { length: props.expectedLength }), 'error')
    shake.value = true
    setTimeout(() => { shake.value = false }, 400)
    inputElement.value?.focus()
    return
  }

  if (props.imageId) emit('submit', props.imageId, trimmedInput)
  flash(t('solution.submitSuccess'), 'success')
  setTimeout(close, 900)
}

// Another image selected in the roll: start from that image's answer
watch(() => props.imageId, () => {
  if (open.value) {
    solutionInput.value = props.existingAnswer || ''
    validationMessage.value = ''
  }
})
</script>

<style scoped>
/* Sits centred just above the thumbnail roll (130px + 2px border) */
.solution-pill {
  position: fixed;
  left: 50%;
  bottom: 148px;
  transform: translateX(-50%);
  z-index: 1001;
  display: flex;
  align-items: center;
  height: 52px;
  width: 190px;
  border-radius: 26px;
  transition: width 0.35s cubic-bezier(0.2, 0.9, 0.3, 1.1), background 0.25s, box-shadow 0.25s;
  cursor: pointer;
}

.solution-pill.open {
  width: min(440px, calc(100vw - 32px));
  cursor: default;
  padding: 6px 6px 6px 20px;
}

.solution-pill.shake {
  animation: shake 0.35s;
}

@keyframes shake {
  25% { transform: translateX(calc(-50% - 8px)); }
  75% { transform: translateX(calc(-50% + 8px)); }
}

.pill-label {
  flex: 1;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: none;
  border: none;
  color: inherit;
  font: inherit;
  font-weight: 700;
  font-size: 1rem;
  letter-spacing: 0.02em;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-transform: none;
}

.pill-field {
  flex: 1;
  min-width: 0;
  position: relative;
  display: flex;
  align-items: center;
  height: 100%;
}

.pill-field input {
  width: 100%;
  background: transparent;
  border: none;
  outline: none;
  color: inherit;
  font: inherit;
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.pill-field input::placeholder {
  text-transform: none;
  letter-spacing: 0;
  font-weight: 400;
  opacity: 0.6;
}

.pill-check {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  margin-left: 8px;
  border: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.15s, background 0.2s;
}

.pill-check:active {
  transform: scale(0.92);
}

.pill-message {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  transform: translateX(-50%);
  white-space: nowrap;
  padding: 6px 14px;
  border-radius: 14px;
  font-size: 0.85rem;
  font-weight: 600;
  pointer-events: none;
}

.pill-message.success { background: var(--color-success); color: #fff; }
.pill-message.error { background: var(--color-danger); color: #fff; }

.msg-enter-active, .msg-leave-active { transition: opacity 0.2s, transform 0.2s; }
.msg-enter-from, .msg-leave-to { opacity: 0; transform: translate(-50%, 6px); }

.visually-hidden-input { position: absolute; inset: 0; opacity: 0; caret-color: transparent; }
.letter-boxes { display: flex; gap: 4px; margin: 0 auto; pointer-events: none; }
.letter-box {
  width: clamp(18px, 6.5vw, 28px);
  height: 34px;
  border-bottom: 3px solid var(--color-success);
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 1.1rem;
  text-transform: uppercase;
}
/* The answer sheet's letter: a full box instead of only the line */
.letter-box.key { border: 3px solid var(--color-success); border-radius: 4px; }
.letter-box.filled { border-color: var(--color-success); }
.letter-box.cursor { border-color: var(--color-dark); }

/* Pill with a green outline */
.solution-pill {
  background: var(--color-surface);
  color: var(--color-success-text);
  border: 2px solid var(--color-success);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.3);
}
.solution-pill.open { color: var(--color-dark); padding-left: 12px; }
/* Underline only when there are no letter boxes (unknown length) */
.solution-pill.open .pill-field:not(:has(.letter-boxes))::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 10px;
  height: 2px;
  background: var(--color-success);
  opacity: 0.5;
}
.pill-check { background: var(--color-surface); color: var(--color-success); border: 2px solid var(--color-success); }
.pill-check:hover { background: var(--color-success); color: #fff; }

</style>
