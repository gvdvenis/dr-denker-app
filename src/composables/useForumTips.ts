import { ref, computed } from 'vue'
import { SUPABASE_URL, SUPABASE_KEY } from '../supabase'
import { liveFetch } from './useOnline'

export interface ForumTip {
  id: number
  parent: number
  author: string
  date: string
  text: string
  puzzle?: number
}

// Kept in localStorage so a reopened app only asks for comments changed since its last request (cursor)
const CACHE_KEY = 'dr-denker-forum-tips'
const cached: { tips: ForumTip[]; fullAt: number; cursor?: string } = (() => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '') } catch { return { tips: [], fullAt: 0 } }
})()

const tips = ref<ForumTip[]>(cached.tips)
const isLoading = ref(false)
let loadedAt = 0

// Supabase scrapes the forum every 5 minutes while the tips are in use (supabase/functions/scrape-forum-tips);
// an installed app can stay open for days, so it asks again when older than this
const MAX_AGE = 15 * 60 * 1000
// Once a day everything is fetched again, to drop removed comments
const FULL_AGE = 24 * 60 * 60 * 1000
// The first request after a quiet hour starts a scrape; the app then asks again this often until it is done
const RETRY_MS = 2000
const MAX_RETRIES = 5

type Row = Omit<ForumTip, 'text' | 'puzzle'> & { html: string; puzzle: number | null }
const since = async (cursor?: string): Promise<{ refreshing: boolean; now: string; tips: Row[] }> => {
  const res = await liveFetch(`${SUPABASE_URL}/rest/v1/rpc/forum_tips_since`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ since: cursor ?? null }),
  })
  if (!res.ok) throw new Error(res.statusText)
  return res.json()
}

const toText = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? ''

export function useForumTips() {
  const loadTips = async () => {
    if (isLoading.value || Date.now() - loadedAt < MAX_AGE) return
    isLoading.value = true
    try {
      const full = Date.now() - cached.fullAt > FULL_AGE
      const rows: Row[] = []
      let cursor = full ? undefined : cached.cursor
      for (let tries = 0; ; tries++) {
        const res = await since(cursor)
        cursor = res.now
        rows.push(...res.tips)
        if (!res.refreshing || tries >= MAX_RETRIES) break
        await new Promise(r => setTimeout(r, RETRY_MS))
      }
      const fresh = rows.map(({ html, puzzle, ...t }) => ({ ...t, puzzle: puzzle ?? undefined, text: toText(html) }))
      // A changed comment replaces the copy we had
      const byId = new Map((full ? [] : tips.value).map(t => [t.id, t]))
      for (const t of fresh) byId.set(t.id, t)
      tips.value = [...byId.values()]
      if (full) cached.fullAt = Date.now()
      cached.cursor = cursor
      localStorage.setItem(CACHE_KEY, JSON.stringify({ tips: tips.value, fullAt: cached.fullAt, cursor }))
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
