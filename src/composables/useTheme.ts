import { ref } from 'vue'

export const THEMES = ['auto', 'light', 'dark'] as const
export type Theme = typeof THEMES[number]

// Same key as the script in index.html, which reads it before the first paint and applies the look
const KEY = 'dr-denker-theme'

const stored = (): Theme => {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'auto'
  } catch {
    return 'auto'
  }
}

// Kept per device. Never written at start-up: WhatsNewSheet.vue takes any dr-denker-* key for a returning player
export const theme = ref<Theme>(stored())

export function setTheme(value: Theme) {
  theme.value = value
  window.__applyTheme(value)
  try {
    if (value === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, value)
  } catch (error) {
    console.error('Error saving theme to localStorage:', error)
  }
}
