<template>
  <BaseSheet :title="$t('about.title')" @close="emit('close')">
    <ScrollArea class="about">
      <img class="logo" :src="logo" alt="" />
      <h3>Dr. Denker {{ EDITION }}</h3>
      <p class="version">{{ $t('whatsNew.version', { version: entries[0].version }) }}</p>

      <p>{{ $t('about.credits') }}</p>
      <p>{{ $t('about.subscribe') }}</p>
      <a class="primary" href="https://abonnement.dvhn.nl" target="_blank" rel="noopener">{{ $t('about.subscribeButton') }}</a>
      <a class="link" href="https://www.dvhn.nl" target="_blank" rel="noopener">{{ $t('about.site') }}</a>

      <h4>{{ $t('about.tipsTitle') }}</h4>
      <p>{{ $t('about.tips') }} <a href="https://roderik.net" target="_blank" rel="noopener">roderik.net</a></p>

      <h4>{{ $t('about.disclaimerTitle') }}</h4>
      <ul>
        <li>{{ $t('about.unofficial') }}</li>
        <li>{{ $t('about.rights') }}</li>
        <i18n-t keypath="about.notSubmitted" tag="li" scope="global">
          <template #story><button class="story" @click="emit('story')">{{ $t('about.story') }}</button></template>
        </i18n-t>
      </ul>
    </ScrollArea>
  </BaseSheet>
</template>

<script setup lang="ts">
import BaseSheet from './BaseSheet.vue'
import ScrollArea from './ScrollArea.vue'
import { EDITION } from '../edition'
import entries from '../whats-new.json'

const emit = defineEmits<{ close: []; story: [] }>()
const logo = import.meta.env.BASE_URL + 'icons/icon-512x512.png'
</script>

<style scoped>
.about { line-height: 1.5; }

.logo {
  display: block;
  width: 180px;
  margin: -20px auto -24px; /* the icon has a wide transparent margin */
}

h3 { margin: 0; text-align: center; font: 700 26px/1.1 Georgia, 'Times New Roman', serif; }
h4 { margin: 18px 0 4px; }
p { margin: 0 0 10px; }
ul { margin: 0; padding-left: 20px; }
li + li { margin-top: 6px; }
a, .story { color: var(--color-info-dark); }
.version { margin: 4px 0 12px; text-align: center; font-size: var(--font-size-sm); color: var(--color-gray-light); }
.story { padding: 0; border: none; background: none; font: inherit; text-decoration: underline; cursor: pointer; }

.primary, .link { display: block; padding: 11px; text-align: center; }

.primary {
  border-radius: var(--radius-pill);
  background: var(--color-info);
  color: var(--color-white);
  font-weight: 700;
  text-decoration: none;
}

.primary:hover { background: var(--color-info-dark); }
</style>
