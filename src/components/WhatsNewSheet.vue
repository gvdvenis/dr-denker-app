<template>
  <BaseSheet v-if="unseen.length" :title="$t('whatsNew.title')" @close="close">
    <ScrollArea>
      <section v-for="e in unseen" :key="e.version">
        <h3>{{ $t('whatsNew.version', { version: e.version }) }}</h3>
        <ul>
          <li v-for="line in e[locale as 'nl' | 'en'] ?? e.en" :key="line">{{ line }}</li>
        </ul>
      </section>
    </ScrollArea>
  </BaseSheet>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseSheet from './BaseSheet.vue'
import ScrollArea from './ScrollArea.vue'
import entries from '../whats-new.json'

// Newest entry first, its version is the app's version; written with the whats-new skill (.claude/skills/whats-new)
type Entry = { version: string, nl: string[], en: string[] }
const KEY = 'dr-denker-whats-new'
const latest = (entries as Entry[])[0]?.version

// A new player has nothing to catch up on; someone who used the app before this dialog existed gets the latest entry.
// Anything the app stored counts (answers, a closed hint, cached tips, a sign-in), so not only players with answers.
const usedBefore = Object.keys(localStorage).some(k => k.startsWith('dr-denker-') || k.startsWith('sb-'))
const seen = localStorage.getItem(KEY) ?? (usedBefore ? '' : latest)
const index = (entries as Entry[]).findIndex(e => e.version === seen)
const unseen = ref((entries as Entry[]).slice(0, Math.min(index < 0 ? 1 : index, 3)))
if (!unseen.value.length && latest) localStorage.setItem(KEY, latest)

const { locale } = useI18n()

const close = () => {
  localStorage.setItem(KEY, latest)
  unseen.value = []
}

// From the profile menu: the newest entries again, also when already seen
const show = () => { unseen.value = (entries as Entry[]).slice(0, 3) }
defineExpose({ show })
</script>

<style scoped>
h3 {
  margin: 4px 0 0;
  font-size: var(--font-size-sm);
  color: var(--color-gray-light);
}

section + section {
  margin-top: 16px;
}

ul {
  margin: 4px 0 0;
  padding-left: 20px;
  line-height: 1.5;
}

li + li {
  margin-top: 8px;
}
</style>
