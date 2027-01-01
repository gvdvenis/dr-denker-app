<template>
  <Teleport to="body">
    <div class="menu-backdrop" @click.self="emit('close')">
      <ScrollArea class="menu" role="menu">
        <template v-if="user">
          <div class="head">
            <img v-if="profile.photo" class="face" :src="profile.photo" alt="" />
            <span v-else class="face">{{ profile.emoji }}</span>
            <div class="who">
              <strong>{{ profile.name }}</strong>
              <small>{{ user.email }}</small>
              <small :class="['state', state]">{{ $t(`account.state.${state}`) }}</small>
            </div>
          </div>
          <button role="menuitem" @click="emit('pickName')">🎲 {{ $t('account.pickName') }}</button>
          <button role="menuitem" @click="signOut(); emit('close')">↩ {{ $t('account.signOut') }}</button>
        </template>
        <template v-else>
          <div class="head out">
            <strong>{{ $t('account.signedOut') }}</strong>
            <p>{{ $t('account.why') }}</p>
          </div>
          <button class="cta" @click="emit('signIn')">{{ $t('account.signIn') }}</button>
        </template>
        <button role="menuitem" @click="emit('whatsNew')">✨ {{ $t('whatsNew.title') }}</button>
        <button role="menuitem" @click="emit('about')">💡 {{ $t('about.title') }}</button>
        <div class="theme" role="group" aria-labelledby="theme-label">
          <span id="theme-label">🌗 {{ $t('account.theme.label') }}</span>
          <div class="theme-bar">
            <button v-for="value in THEMES" :key="value" role="menuitemradio" :aria-checked="theme === value" @click="setTheme(value)">{{ $t(`account.theme.${value}`) }}</button>
          </div>
        </div>
      </ScrollArea>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ScrollArea from './ScrollArea.vue'
import { user, profile, sending, signOut } from '../composables/useSync'
import { offline } from '../composables/useOnline'
import { useEscape } from '../composables/useEscape'
import { theme, setTheme, THEMES } from '../composables/useTheme'

const emit = defineEmits<{ close: []; signIn: []; pickName: []; whatsNew: []; about: [] }>()
useEscape(() => emit('close'))
const state = computed(() => (offline.value || !navigator.onLine ? 'off' : sending.value ? 'sync' : 'ok'))
</script>

<style scoped>
.menu-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2900;
}

.menu {
  position: absolute;
  top: calc(var(--top-bar-height) + 4px);
  right: 8px;
  width: min(300px, calc(100vw - 16px));
  max-height: calc(100dvh - var(--top-bar-height) - 12px); /* scrolls on a phone held sideways */
  padding: 6px 6px 0; /* the space below is in .theme: ScrollArea counts bottom padding as more to scroll */
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  border: 1px solid var(--color-gray-lightest);
}

.head {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px;
  border-bottom: 1px solid var(--color-gray-lightest);
  margin-bottom: 4px;
}

.head.out { flex-direction: column; align-items: stretch; gap: 4px; }
.head p { margin: 0; font-size: var(--font-size-sm); color: var(--color-gray-light); }

.face {
  width: 46px;
  height: 46px;
  flex: none;
  border-radius: 50%;
  background: var(--color-success-light-bg);
  display: grid;
  place-items: center;
  font-size: 26px;
  object-fit: cover;
}

.who { display: flex; flex-direction: column; min-width: 0; }
.who small { color: var(--color-gray-light); overflow: hidden; text-overflow: ellipsis; }
.state.ok { color: var(--color-success-darkest, #1b5e20); }
.state.sync { color: var(--color-link); }
.state.off { color: var(--color-warning-text); }

button {
  display: block;
  width: 100%;
  padding: 11px 10px;
  border: none;
  background: none;
  border-radius: var(--radius-md);
  text-align: left;
  font: inherit;
  color: var(--color-dark);
  cursor: pointer;
}

button:hover { background: var(--color-hover); }

.cta {
  margin-top: 4px;
  text-align: center;
  font-weight: 700;
  color: var(--color-white);
  background: var(--color-info);
  border-radius: var(--radius-pill);
}

.cta:hover { background: var(--color-info-dark); }

.theme {
  margin-top: 4px;
  padding: 10px 10px 14px;
  border-top: 1px solid var(--color-gray-lightest);
  color: var(--color-dark);
}

.theme-bar {
  display: flex;
  margin-top: 8px;
  padding: 3px;
  background: var(--color-hover);
  border: 1px solid var(--color-gray-lightest);
  border-radius: var(--radius-pill);
}

.theme-bar button {
  flex: 1 1 0;
  padding: 7px 4px;
  border-radius: var(--radius-pill);
  text-align: center;
}

.theme-bar button[aria-checked="true"] {
  background: var(--color-surface);
  box-shadow: 0 0 0 2px var(--color-success);
  font-weight: 700;
}
</style>
