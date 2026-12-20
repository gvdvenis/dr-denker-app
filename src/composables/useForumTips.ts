import { ref, computed } from 'vue'
import { SUPABASE_URL, SUPABASE_KEY } from '../supabase'

export interface ForumTip {
  id: number
  parent: number
  author: string
  date: string
  text: string
  puzzle?: number
}

// Kept in localStorage so a reopened app only asks for comments newer than the last one it has
const CACHE_KEY = 'dr-denker-forum-tips'
const cached: { tips: ForumTip[]; fullAt: number } = (() => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '') } catch { return { tips: [], fullAt: 0 } }
})()

const tips = ref<ForumTip[]>(cached.tips)
const isLoading = ref(false)
let loadedAt = 0

// The forum_tips table is refreshed every 5 minutes by Supabase (supabase/functions/scrape-forum-tips);
// an installed app can stay open for days, so it asks again when older than this
const MAX_AGE = 15 * 60 * 1000
// Once a day everything is fetched again, to pick up edited and removed comments
const FULL_AGE = 24 * 60 * 60 * 1000
const PAGE = 1000 // Supabase's default row limit per request

const toText = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? ''

export function useForumTips() {
  const loadTips = async () => {
    if (isLoading.value || Date.now() - loadedAt < MAX_AGE) return
    isLoading.value = true
    try {
      const full = Date.now() - cached.fullAt > FULL_AGE
      const rows: (Omit<ForumTip, 'text' | 'puzzle'> & { html: string; puzzle: number | null })[] = []
      for (let last = full ? 0 : Math.max(0, ...tips.value.map(t => t.id)), page; ; last = rows[rows.length - 1].id) {
        const res = await fetch(
          `${SUPABASE_URL}/rest/v1/forum_tips?select=id,parent,author,date,html,puzzle&id=gt.${last}&order=id&limit=${PAGE}`,
          { headers: { apikey: SUPABASE_KEY } },
        )
        if (!res.ok) throw new Error(res.statusText)
        rows.push(...(page = await res.json()))
        if (page.length < PAGE) break
      }
      const fresh = rows.map(({ html, puzzle, ...t }) => ({ ...t, puzzle: puzzle ?? undefined, text: toText(html) }))
      tips.value = full ? fresh : [...tips.value, ...fresh]
      if (full) cached.fullAt = Date.now()
      localStorage.setItem(CACHE_KEY, JSON.stringify({ tips: tips.value, fullAt: cached.fullAt }))
      loadedAt = Date.now()
    } catch (err) {
      console.error('Error loading forum tips:', err) // keep showing what we had
    } finally {
      isLoading.value = false
    }
  }

  const tipsByPuzzle = computed(() => {
    const map: Record<number, ForumTip[]> = {}
    for (const t of tips.value) if (t.puzzle) (map[t.puzzle] ??= []).push(t)
    return map
  })

  return { tips, isLoading, loadTips, tipsByPuzzle }
}

// One puzzle's tips as threads: each thread's first comment, newest thread first, then its replies
// oldest first. A reply whose parent is filed under another puzzle starts a thread of its own.
export function toThreads(list: ForumTip[]) {
  const ids = new Set(list.map(t => t.id))
  const byDate = (a: ForumTip, b: ForumTip) => a.date.localeCompare(b.date)
  const repliesTo = (id: number): ForumTip[] =>
    list.filter(t => t.parent === id).sort(byDate).flatMap(t => [t, ...repliesTo(t.id)])
  return list
    .filter(t => !ids.has(t.parent))
    .sort((a, b) => byDate(b, a))
    .map(first => ({ first, replies: repliesTo(first.id) }))
}
