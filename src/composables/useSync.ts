import { ref, computed } from 'vue'
import { createClient, type User, type RealtimeChannel } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_KEY } from '../supabase'
import { EDITION } from '../edition'
import { liveFetch } from './useOnline'
import { useLocalStorage } from './useLocalStorage'

// Syncs answers between a player's devices. Newest change per puzzle wins; a cleared answer is sent as ''.
export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: liveFetch } })

export const user = ref<User | null>(null)
// Requests on their way to the server: the avatar's dot blinks blue meanwhile
export const sending = ref(0)

export const profile = computed(() => {
  const m = user.value?.user_metadata ?? {}
  return { name: m.display_name as string | undefined, emoji: (m.emoji as string) || '🦉', photo: m.avatar_url as string | undefined, picked: !!m.name_picked }
})

type Row = { edition: string; puzzle: number; answer: string; updated_at: string }
const edition = String(EDITION)
const { solutions, saveSolution, changedAt } = useLocalStorage()

function applyRow(row: Row) {
  const time = Date.parse(row.updated_at)
  if (row.edition === edition && time > changedAt(row.puzzle)) saveSolution(row.puzzle, row.answer, time)
}

async function busy<T>(work: PromiseLike<T>) {
  sending.value++
  try { return await work } finally { sending.value-- }
}

// shortcut: two devices saving the same puzzle in the same moment: the last upsert wins even if older; fine for one player
async function push(puzzles: number[]) {
  if (!user.value || !puzzles.length) return
  const rows = puzzles.map(puzzle => ({
    edition, puzzle,
    answer: solutions.value.get(puzzle)?.answer ?? '',
    updated_at: new Date(changedAt(puzzle)).toISOString(),
  }))
  const { error } = await busy(supabase.from('answers').upsert(rows))
  if (error) throw error
}

// Fetch the server's answers, keep the newest of each puzzle, send what this device has newer
async function pullAndPush() {
  if (!user.value) return
  const { data, error } = await busy(supabase.from('answers').select('edition, puzzle, answer, updated_at').eq('edition', edition))
  if (error) throw error
  const remote = new Map(data.map(r => [r.puzzle, Date.parse(r.updated_at)]))
  data.forEach(applyRow)
  const newer = Array.from({ length: 40 }, (_, i) => i + 1).filter(p => changedAt(p) > (remote.get(p) ?? 0))
  await push(newer)
}

let running: Promise<void> | null = null
export function syncNow() {
  running ??= pullAndPush().catch(err => console.warn('Sync failed:', err)).finally(() => (running = null))
  return running
}

// After saving an answer here. If it fails (offline), the next sync sends it, as it is newer than the server's copy.
export const pushAnswer = (puzzle: number) => push([puzzle]).catch(err => console.warn('Sending answer failed:', err))

// Live updates from the player's other devices; a sync on (re)connect catches what was missed
let channel: RealtimeChannel | null = null
function listen() {
  if (channel || !user.value || document.hidden) return
  channel = supabase
    .channel('answers')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'answers', filter: `user_id=eq.${user.value.id}` },
      payload => applyRow(payload.new as Row))
    // An error can be the connection limit rather than no network: fall back to a plain sync, which sets offline when it fails
    .subscribe(status => { if (status !== 'CLOSED') syncNow() })
}
function stopListening() {
  if (channel) supabase.removeChannel(channel)
  channel = null
}

// Call once the local answers are loaded, so a merge never runs against an empty list
export function startSync() {
  supabase.auth.onAuthStateChange((_event, session) => {
    user.value = session?.user ?? null
    // Supabase advises not to call it from inside this callback; listen() does nothing when already listening
    setTimeout(() => (user.value ? listen() : stopListening()))
  })
  document.addEventListener('visibilitychange', () => (document.hidden ? stopListening() : listen()))
  addEventListener('online', () => syncNow())
}

export async function sendCode(email: string, starter: { name: string; emoji: string }) {
  // The data only lands on a new account: the e-mail greets by this name, and it is the name until the player picks one
  const { error } = await busy(supabase.auth.signInWithOtp({ email, options: { data: { display_name: starter.name, emoji: starter.emoji } } }))
  if (error) throw error
}

export async function verifyCode(email: string, token: string) {
  const { data, error } = await busy(supabase.auth.verifyOtp({ email, token, type: 'email' }))
  if (error) throw error
  user.value = data.user
}

export async function saveProfile(data: { display_name?: string; emoji?: string; avatar_url?: string | null; name_picked?: boolean }) {
  const { data: result, error } = await busy(supabase.auth.updateUser({ data }))
  if (error) throw error
  user.value = result.user
}

export async function signOut() {
  stopListening()
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  user.value = null
}
