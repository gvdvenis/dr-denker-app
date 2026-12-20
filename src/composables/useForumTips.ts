import { ref, computed } from 'vue'

export interface ForumTip {
  id: number
  parent: number
  author: string
  date: string
  text: string
  puzzle?: number
}

const tips = ref<ForumTip[]>([])
const isLoading = ref(false)
let loadedAt = 0

// forum-tips.json is refreshed on the server by a scheduled job (see .github/workflows/refresh-tips.yml);
// an installed app can stay open for days, so it is fetched again when older than this
const MAX_AGE = 15 * 60 * 1000

const toText = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? ''

export function useForumTips() {
  const loadTips = async () => {
    if (isLoading.value || Date.now() - loadedAt < MAX_AGE) return
    isLoading.value = true
    try {
      const res = await fetch('/dr-denker-app/forum-tips.json')
      if (!res.ok) throw new Error(res.statusText)
      const raw: (Omit<ForumTip, 'text' | 'puzzle'> & { html: string; puzzle: number | null })[] = await res.json()
      tips.value = raw.map(({ html, puzzle, ...t }) => ({ ...t, puzzle: puzzle ?? undefined, text: toText(html) }))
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
