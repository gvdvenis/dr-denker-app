<template>
  <BaseSheet :title="$t('name.title')" @close="close">
    <form @submit.prevent="save">
      <!-- Big avatar; the dice picks a new name and animal -->
      <div class="face-wrap">
        <img v-if="photo" class="face" :src="photo" alt="" />
        <span v-else class="face">{{ emoji }}</span>
        <button type="button" class="dice" @click="roll" :aria-label="$t('name.roll')" :title="$t('name.roll')">🎲</button>
      </div>

      <!-- Name, edited in place; the input grows with its text so the pencil sits right after it -->
      <label class="name-line">
        <span class="grow" :data-value="name">
          <input v-model="name" size="1" maxlength="20" autocomplete="nickname" :aria-label="$t('name.label')" />
        </span>
        <svg class="pencil" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
      </label>

      <div :class="['grid-wrap', { 'more-up': !atTop, 'more-down': !atEnd }]">
        <div ref="grid" class="choices" @scroll="measure">
          <button v-for="url in photos" :key="url" type="button" :class="['choice', { on: photo === url }]" @click="photo = url">
            <img :src="url" alt="" /><span class="g">G</span>
          </button>
          <button v-for="[e, animal] in ANIMALS" :key="e" type="button" :data-emoji="e" :class="['choice', { on: !photo && emoji === e }]"
            :title="animal" :aria-label="animal" @click="emoji = e; photo = null">{{ e }}</button>
        </div>
        <svg class="chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </div>

      <button class="primary" :disabled="!!problem || busy">{{ problem || $t('name.save') }}</button>
    </form>
  </BaseSheet>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseSheet from './BaseSheet.vue'
import { ANIMALS, randomName, findPhotos } from '../names'
import { user, profile, saveProfile } from '../composables/useSync'

const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

// An account without a name (made before names existed) starts with a suggestion
const start = profile.value.name ? profile.value : randomName()
const name = ref(start.name)
const emoji = ref(start.emoji)
const photo = ref<string | null>(profile.value.photo ?? null)
const photos = ref<string[]>([])
const busy = ref(false)
const grid = ref<HTMLElement>()
const atTop = ref(true)
const atEnd = ref(false)

const problem = computed(() => (!name.value.trim() ? t('name.empty') : ''))

function measure() {
  const el = grid.value!
  atTop.value = el.scrollTop < 4
  atEnd.value = el.scrollTop + el.clientHeight > el.scrollHeight - 4
}

async function roll() {
  const next = randomName()
  name.value = next.name
  emoji.value = next.emoji
  photo.value = null
  await nextTick()
  grid.value?.querySelector(`[data-emoji="${next.emoji}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

// Closing keeps the name already saved; it only marks the question as answered
async function close() {
  if (!profile.value.picked) saveProfile({ name_picked: true }).catch(() => {})
  emit('close')
}

async function save() {
  if (problem.value) return
  busy.value = true
  try {
    await saveProfile({ display_name: name.value.trim(), emoji: emoji.value, avatar_url: photo.value, name_picked: true })
    emit('close')
  } catch {
    // Offline: keep the sheet open so nothing typed is lost
  } finally {
    busy.value = false
  }
}

onMounted(async () => {
  measure()
  if (user.value?.email) photos.value = await findPhotos(user.value.email)
  await nextTick()
  measure()
})
</script>

<style scoped>
form { display: flex; flex-direction: column; align-items: center; }

.face-wrap { position: relative; margin-top: 4px; }

.face {
  width: 92px;
  height: 92px;
  border-radius: 50%;
  background: var(--color-success-light-bg);
  border: 3px solid var(--color-success);
  display: grid;
  place-items: center;
  font-size: 52px;
  object-fit: cover;
}

.dice {
  position: absolute;
  right: -4px;
  bottom: -2px;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: var(--color-white);
  box-shadow: var(--shadow-base);
  font-size: 21px;
  line-height: 28px;
  cursor: pointer;
}

/* Name with the pencil right after it; padding on the left as wide as the pencil keeps the text centred */
.name-line {
  align-self: stretch;
  margin: 12px 3px 16px;
  padding: 2px 0 6px 19px;
  display: flex;
  justify-content: center;
  align-items: center;
  border-bottom: 2px dashed var(--color-success);
  cursor: text;
}

.name-line:focus-within { border-bottom: 2px solid var(--color-info); }

.grow { display: inline-grid; max-width: calc(100% - 19px); }
.grow::after { content: attr(data-value) ' '; visibility: hidden; white-space: pre; grid-area: 1 / 1; }

.grow input,
.grow::after {
  grid-area: 1 / 1;
  font: inherit;
  font-size: 22px;
  font-weight: 700;
  padding: 0;
}

.grow input { width: 100%; min-width: 1ch; border: none; outline: none; text-align: center; color: var(--color-dark); background: none; }

.pencil { width: 16px; height: 16px; margin-left: 3px; color: var(--color-gray-light); flex: none; }
.name-line:focus-within .pencil { visibility: hidden; }

/* Animal grid: scrolls inside the sheet, no visible scrollbar; shadows and a chevron show there is more */
.grid-wrap { position: relative; align-self: stretch; }

.choices {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 6px;
  padding: 3px;
  max-height: min(34vh, 300px);
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: none;
}

.choices::-webkit-scrollbar { display: none; }

.grid-wrap::before,
.grid-wrap::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 10px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s;
  z-index: 1;
}

.grid-wrap::before { top: 0; background: linear-gradient(rgba(0, 0, 0, 0.08), transparent); }
.grid-wrap::after { bottom: 0; background: linear-gradient(transparent, rgba(0, 0, 0, 0.08)); }
.more-up::before,
.more-down::after { opacity: 1; }

.chevron {
  position: absolute;
  left: 50%;
  bottom: 4px;
  width: 26px;
  height: 26px;
  margin-left: -13px;
  padding: 3px;
  border-radius: 50%;
  background: var(--color-white);
  color: var(--color-gray-light);
  box-shadow: var(--shadow-base);
  pointer-events: none;
  transition: opacity 0.2s;
  z-index: 2;
}

.grid-wrap:not(.more-down) .chevron { opacity: 0; }

.choice {
  position: relative;
  aspect-ratio: 1;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  background: var(--color-bg-light);
  font-size: 26px;
  cursor: pointer;
}

.choice.on { border-color: var(--color-success); background: var(--color-success-light-bg); }
.choice img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }

.g {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--color-info);
  color: var(--color-white);
  font-size: 10px;
  font-weight: 800;
  line-height: 16px;
}

.primary {
  align-self: stretch;
  margin-top: 14px;
  height: 48px;
  border: none;
  border-radius: var(--radius-pill);
  background: var(--color-success);
  color: var(--color-white);
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

.primary:disabled { background: var(--color-gray-lighter); color: var(--color-gray-light); cursor: default; }

@media (min-width: 769px) {
  .choices { grid-template-columns: repeat(8, 1fr); }
  .choice { font-size: 22px; }
}
</style>
