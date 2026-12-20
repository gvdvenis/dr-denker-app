<template>
  <BaseSheet v-if="lines.length" :title="$t('whatsNew.title')" @close="close">
    <ScrollArea>
      <ul>
        <li v-for="line in lines" :key="line">{{ line }}</li>
      </ul>
    </ScrollArea>
  </BaseSheet>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BaseSheet from './BaseSheet.vue'
import ScrollArea from './ScrollArea.vue'
import { EDITION } from '../edition'
import entries from '../whats-new.json'

// Newest entry first; written with the whats-new skill (.claude/skills/whats-new)
type Entry = { id: string, nl: string[], en: string[] }
const KEY = 'dr-denker-whats-new'
const latest = (entries as Entry[])[0]?.id

// A new player has nothing to catch up on; a player from before this dialog (has answers) gets the latest entry
const seen = localStorage.getItem(KEY) ?? (localStorage.getItem(`dr-denker-solutions-${EDITION}`) ? '' : latest)
const index = (entries as Entry[]).findIndex(e => e.id === seen)
const unseen = ref((entries as Entry[]).slice(0, Math.min(index < 0 ? 1 : index, 3)))
if (!unseen.value.length && latest) localStorage.setItem(KEY, latest)

const { locale } = useI18n()
const lines = computed(() => unseen.value.flatMap(e => e[locale.value as 'nl' | 'en'] ?? e.en))

const close = () => {
  localStorage.setItem(KEY, latest)
  unseen.value = []
}
</script>

<style scoped>
ul {
  margin: 4px 0 0;
  padding-left: 20px;
  line-height: 1.5;
}

li + li {
  margin-top: 8px;
}
</style>
