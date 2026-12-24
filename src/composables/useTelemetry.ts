import { SUPABASE_URL, SUPABASE_KEY } from '../supabase'

// Anonymous usage counters (README.md, Privacy). The server only adds 1 to a shared counter per day; this device
// remembers what it counted today, so each action counts once per device per day (app opens: once per hour).
const KEY = 'dr-denker-counted'
const TZ = 'Europe/Amsterdam'
type Counter = [metric: string, key?: string | number]
type State = { counted?: boolean; day?: string; week?: string; month?: string; done: string[] }

let state: State = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '') } catch { return null } })() ?? { done: [] }

const ymd = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: TZ }) // YYYY-MM-DD
function periods() {
  const now = new Date(), day = ymd(now), monday = new Date(day + 'T12:00:00Z')
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7)
  return { day, week: ymd(monday), month: day.slice(0, 7), hour: now.toLocaleString('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }) }
}

function send(list: Counter[]) {
  const day = periods().day
  if (state.day !== day) { state.day = day; state.done = [] }
  const counters = list.filter(([m, k = '']) => !state.done.includes(m + ':' + k) && state.done.push(m + ':' + k))
  localStorage.setItem(KEY, JSON.stringify(state))
  if (!counters.length) return
  // shortcut: a count made offline is lost; fine for rough numbers
  fetch(SUPABASE_URL + '/rest/v1/rpc/count_usage', {
    method: 'POST', keepalive: true,
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ counters: counters.map(([m, k = '']) => [m, String(k)]) }),
  }).catch(() => {})
}

export const track = (metric: 'puzzle' | 'answer' | 'feature', key: string | number) => send([[metric, key]])

// App opened or brought back: counts the device for today, this week, this month and this hour
export function trackOpen() {
  const p = periods()
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone
  const list: Counter[] = [['devices'], ['hour', p.hour], ['lang', document.documentElement.lang], ['mode', standalone ? 'app' : 'browser']]
  if (state.week !== p.week) { state.week = p.week; list.push(['week']) }
  if (state.month !== p.month) { state.month = p.month; list.push(['month']) }
  if (!state.counted) { state.counted = true; list.push(['new']) }
  send(list)
}
