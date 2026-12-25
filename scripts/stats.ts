// Local stats board: reads Supabase (database + usage API) and Brevo, writes stats/index.html and opens it.
// Run: npm run stats. Needs secrets.local (SUPABASE_DB_PASSWORD, BREVO_API_KEY) and Bun (its built-in Postgres client).
const root = new URL('..', import.meta.url).pathname
const env = Object.fromEntries((await Bun.file(root + 'secrets.local').text()).split('\n')
  .filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]))
if (!env.SUPABASE_DB_PASSWORD || !env.BREVO_API_KEY) throw new Error('secrets.local needs SUPABASE_DB_PASSWORD and BREVO_API_KEY')

// Free-plan limits (Supabase free tier, Brevo free plan); change these when a plan changes
const LIMITS = { dbBytes: 500 * 1024 ** 2, mau: 50_000, emailsPerDay: 300 }
const TZ = 'Europe/Amsterdam'
const REF = 'sudeextbhjlvoppikjzc'

// Supabase request counts need an access token: secrets.local, else the Supabase CLI login, else ask once
const cliToken = Bun.file(Bun.env.HOME + '/.supabase/access-token')
if (!env.SUPABASE_ACCESS_TOKEN && await cliToken.exists()) env.SUPABASE_ACCESS_TOKEN = (await cliToken.text()).trim()
if (!env.SUPABASE_ACCESS_TOKEN && process.stdin.isTTY) {
  console.log('No Supabase access token (secrets.local or ~/.supabase/access-token). Make one at https://supabase.com/dashboard/account/tokens')
  const token = prompt('Paste it here (Enter to skip):')?.trim()
  if (token) {
    const f = Bun.file(root + 'secrets.local')
    await Bun.write(f, (await f.text()).replace(/\n?$/, '\n') + 'SUPABASE_ACCESS_TOKEN=' + token + '\n')
    env.SUPABASE_ACCESS_TOKEN = token
  }
}

const sql = new Bun.SQL({ hostname: 'aws-0-eu-central-1.pooler.supabase.com', port: 5432, username: 'postgres.' + REF,
  password: env.SUPABASE_DB_PASSWORD, database: 'postgres', tls: true })
const brevo = (path: string) => fetch('https://api.brevo.com/v3/' + path, { headers: { 'api-key': env.BREVO_API_KEY } })
  .then(r => r.ok ? r.json() : Promise.reject(new Error('Brevo ' + path + ': ' + r.status)))
const supa = (path: string) => !env.SUPABASE_ACCESS_TOKEN ? Promise.resolve(null) :
  fetch('https://api.supabase.com' + path, { headers: { Authorization: 'Bearer ' + env.SUPABASE_ACCESS_TOKEN } }).then(r => r.ok ? r.json() : null, () => null)

const [counters, users, [db], [mau], account, mail, project, apiCounts, forum] = await Promise.all([
  sql`select day::text as day, metric, key, n from public.usage_counters where day > current_date - 400`,
  sql`select u.email, u.raw_user_meta_data->>'display_name' as name, u.raw_user_meta_data->>'emoji' as emoji, u.created_at,
    (select max(coalesce(s.refreshed_at, s.updated_at)) from auth.sessions s where s.user_id = u.id) as last_active,
    (select count(*) from public.answers a where a.user_id = u.id and a.answer <> '')::int as answers
    from auth.users u order by u.created_at desc`,
  sql`select pg_database_size('postgres')::bigint as bytes`,
  // Supabase counts a user as monthly active when they sign in or refresh a session that month
  sql`select count(distinct user_id)::int as n from auth.sessions
    where coalesce(refreshed_at, updated_at, created_at) >= date_trunc('month', now() at time zone 'UTC')`,
  brevo('account'),
  brevo('smtp/statistics/reports?days=30'),
  supa('/v1/projects/' + REF),
  // shortcut: egress, Edge Function and Realtime meters (/v2/organizations/{slug}/usage/meters) answer 403 "not available yet"; add them once they open
  supa('/v1/projects/' + REF + '/analytics/endpoints/usage.api-counts?interval=7day'),
  // date is WordPress site time, so its first 10 characters are the forum's own day
  sql`select left(date, 10) as day, count(*)::int as n, count(distinct author)::int as authors from public.forum_tips group by 1`,
])
sql.close()

// ---- shape the data ----
const fmtDay = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: TZ }) // YYYY-MM-DD
const today = fmtDay(new Date())
const daysBack = (n: number) => fmtDay(new Date(Date.now() - n * 864e5))
const last30 = Array.from({ length: 30 }, (_, i) => daysBack(29 - i))
const monday = (d: string) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return x.toISOString().slice(0, 10) }
const sum = (metric: string, from = '0000', key?: string) =>
  counters.filter((c: any) => c.metric === metric && c.day >= from && (key === undefined || c.key === key)).reduce((s: number, c: any) => s + c.n, 0)
const byKey = (metric: string, from: string) => {
  const m = new Map<string, number>()
  for (const c of counters) if (c.metric === metric && c.day >= from) m.set(c.key, (m.get(c.key) ?? 0) + c.n)
  return [...m].sort((a, b) => b[1] - a[1])
}
const since30 = last30[0]
const people = {
  week: sum('week', monday(today)),
  month: sum('month', today.slice(0, 7) + '-01'),
  newMonth: sum('new', today.slice(0, 7) + '-01'),
}
const perDay = last30.map(d => ({ label: d, n: counters.filter((c: any) => c.metric === 'devices' && c.day === d).reduce((s: number, c: any) => s + c.n, 0) }))
const weeks = Array.from({ length: 8 }, (_, i) => monday(daysBack((7 - i) * 7))).map(w => ({ label: w, n: counters.find((c: any) => c.metric === 'week' && c.day === w)?.n ?? 0 }))
const mails = mail.reports.map((r: any) => ({ day: r.date, n: r.requests }))
const sentToday = mails.find((r: any) => r.day === today)?.n ?? 0
const busiestMail = Math.max(0, ...mails.map((r: any) => r.n))

// ---- render ----
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
const when = (d: Date | null) => d ? d.toLocaleString('nl-NL', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' }) : '—'
const nf = (n: number) => n.toLocaleString('nl-NL')
const dm = (d: string) => Number(d.slice(8)) + '/' + Number(d.slice(5, 7))

function bars(title: string, unit: string, data: { label: string; n: number }[], tick: (l: string, i: number) => string, note = '') {
  const W = 640, H = 140, max = Math.max(1, ...data.map(d => d.n)), bw = W / data.length
  const empty = data.every(d => !d.n)
  const marks = data.map((d, i) => {
    const h = d.n ? Math.max(2, (d.n / max) * (H - 16)) : 0
    return '<g class="bar"><rect class="hit" x="' + i * bw + '" y="0" width="' + bw + '" height="' + H + '"/>' +
      (h ? '<rect class="mark" x="' + (i * bw + 1) + '" y="' + (H - h) + '" width="' + Math.max(1, bw - 2) + '" height="' + h + '" rx="2"/>' : '') +
      '<title>' + esc(d.label) + ': ' + d.n + ' ' + esc(unit) + '</title></g>'
  }).join('')
  const ticks = data.map((d, i) => tick(d.label, i) ? '<text x="' + (i * bw + bw / 2) + '" y="' + (H + 14) + '">' + esc(tick(d.label, i)) + '</text>' : '').join('')
  return '<section class="card"><h3>' + esc(title) + '</h3><p class="sub">' + (empty ? 'No data yet' : 'Highest: ' + max + ' ' + esc(unit) + ' · hover a bar') + (note ? ' · ' + esc(note) : '') + '</p>' +
    '<svg viewBox="0 -4 ' + W + ' ' + (H + 22) + '" role="img" aria-label="' + esc(title) + '"><line class="base" x1="0" x2="' + W + '" y1="' + H + '" y2="' + H + '"/>' + marks + ticks + '</svg></section>'
}
const dayTick = (l: string, i: number) => i % 5 === 2 ? dm(l) : ''
const puzzleBars = (title: string, metric: string, unit: string, note: string) =>
  bars(title, unit, Array.from({ length: 40 }, (_, i) => ({ label: 'puzzle ' + (i + 1), n: sum(metric, since30, String(i + 1)) })), (_, i) => (i + 1) % 5 === 0 || i === 0 ? String(i + 1) : '', note)

// Horizontal bars for a ranked list (countries, features)
function ranked(title: string, rows: [string, number][], note: string) {
  const max = Math.max(1, ...rows.map(r => r[1]))
  return '<section class="card"><h3>' + esc(title) + '</h3><p class="sub">' + esc(note) + '</p>' + (rows.length ? rows.map(([k, n]) =>
    '<div class="row"><span>' + esc(k) + '</span><div class="track"><div class="fill" style="width:' + (n / max) * 100 + '%"></div></div><b>' + nf(n) + '</b></div>').join('') : '<p class="sub">No data yet</p>') + '</section>'
}
const FEATURE = { puzzletips: 'Tips on a puzzle', tips: 'Tips page', crossword: 'Crossword (answer sheet)', story: 'Story', signin: 'Signed in', whatsnew: "What's new (menu)", install: 'Installed the app' } as Record<string, string>
const region = new Intl.DisplayNames(['en'], { type: 'region' })
const country = (k: string) => { try { return k === '??' || k === 'XX' ? 'Unknown' : region.of(k) ?? k } catch { return k } }

const big = (label: string, value: number | string, note = '') => '<div class="tile"><p class="label">' + esc(label) + '</p><p class="value">' + esc(value) + '</p><p class="sub">' + esc(note) + '</p></div>'

const limits = [
  { name: 'Sign-in e-mails today (Brevo)', used: sentToday, limit: LIMITS.emailsPerDay, show: sentToday + ' of ' + LIMITS.emailsPerDay + ' per day' },
  { name: 'Busiest e-mail day, last 30 days (Brevo)', used: busiestMail, limit: LIMITS.emailsPerDay, show: busiestMail + ' of ' + LIMITS.emailsPerDay + ' per day' },
  { name: 'Database size (Supabase)', used: Number(db.bytes), limit: LIMITS.dbBytes, show: (Number(db.bytes) / 1024 ** 2).toFixed(1) + ' MB of 500 MB' },
  { name: 'Signed-in players this month (Supabase)', used: mau.n, limit: LIMITS.mau, show: nf(mau.n) + ' of ' + nf(LIMITS.mau) },
].map(l => ({ ...l, pct: (l.used / l.limit) * 100 }))
const worst = limits.reduce((a, b) => (b.pct > a.pct ? b : a))
const level = (p: number) => p >= 90 ? 'critical' : p >= 70 ? 'warning' : 'good'
const verdict = worst.pct >= 70
  ? '<p class="verdict ' + level(worst.pct) + '">⚠ ' + esc(worst.name) + ' is at ' + worst.pct.toFixed(0) + '% of its limit</p>'
  : '<p class="verdict good">✓ Nothing is close to a limit. Closest: ' + esc(worst.name) + ', at ' + worst.pct.toFixed(1) + '%</p>'
const usageLink = project?.organization_slug ? 'https://supabase.com/dashboard/org/' + project.organization_slug + '/usage' : 'https://supabase.com/dashboard/project/' + REF

const api = apiCounts?.result ?? []
const details = '<details class="card"><summary><h3>Details: accounts, e-mails, Supabase requests</h3></summary>' +
  '<table><tr><th>Player</th><th>E-mail</th><th>Signed up</th><th>Last active</th><th>Answers</th></tr>' +
  users.map((u: any) => '<tr><td>' + esc((u.emoji ?? '') + ' ' + (u.name ?? '')) + '</td><td>' + esc(u.email) + '</td><td>' + esc(when(u.created_at)) +
    '</td><td>' + esc(when(u.last_active)) + '</td><td>' + u.answers + '</td></tr>').join('') + '</table>' +
  '<div class="grid">' + bars('Sign-in e-mails per day (Brevo)', 'e-mails', last30.map(d => ({ label: d, n: mails.find((m: any) => m.day === d)?.n ?? 0 })), dayTick) +
  (api.length ? bars('Requests to Supabase per day (not limited on the free plan)', 'requests', api.map((d: any) => ({ label: d.timestamp.slice(0, 10),
    n: d.total_rest_requests + d.total_auth_requests + d.total_realtime_requests + d.total_storage_requests })), l => dm(l)) : '') + '</div></details>'

const html = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
'<title>Dr. Denker stats</title><style>' +
':root{color-scheme:light;--bg:#f6f6f4;--surface:#fff;--text:#191919;--muted:#666;--line:#ddd;--series:#257de0;--good:#008a17;--warning:#c27c00;--critical:#d03b3b}' +
'@media (prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#111;--surface:#191919;--text:#efefef;--muted:#9c9c9c;--line:#333;--series:#338ced;--good:#0aac23;--warning:#d28e05;--critical:#eb6263}}' +
'body{margin:0;padding:24px;font:14px/1.45 system-ui,sans-serif;background:var(--bg);color:var(--text)}main{max-width:1000px;margin:auto}a{color:var(--series)}' +
'h1{margin:0}h2{font-size:18px;margin:28px 0 8px}h3{font-size:14px;margin:0;display:inline}.sub,.label{color:var(--muted);margin:2px 0;font-size:12px}' +
'.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px;margin-bottom:12px}.tile,.card{background:var(--surface);border-radius:10px;padding:14px}' +
'.value{font-size:34px;font-weight:650;margin:2px 0}.verdict{font-size:16px;font-weight:600;margin:0 0 10px}.verdict.good{color:var(--good)}.verdict.warning{color:var(--warning)}.verdict.critical{color:var(--critical)}' +
'.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:12px}.card{margin-bottom:12px}svg{width:100%;height:auto;display:block;margin-top:8px}' +
'.mark{fill:var(--series)}.hit{fill:transparent}.bar:hover .mark{opacity:.75}.base{stroke:var(--line)}svg text{fill:var(--muted);font-size:11px;text-anchor:middle}' +
'.row{display:grid;grid-template-columns:minmax(120px,38%) 1fr 56px;gap:10px;align-items:center;margin-top:6px}.row b{text-align:right;font-weight:500}.track{height:8px;background:var(--line);border-radius:4px}.fill{height:100%;background:var(--series);border-radius:4px;min-width:2px}' +
'.fill.good{background:var(--good)}.fill.warning{background:var(--warning)}.fill.critical{background:var(--critical)}' +
'table{border-collapse:collapse;width:100%;margin:10px 0}th,td{text-align:left;padding:5px 8px;border-bottom:1px solid var(--line)}th{color:var(--muted);font-weight:500}summary{cursor:pointer}' +
'</style><main><h1>Dr. Denker stats</h1><p class="sub">' + esc(when(new Date())) + ' · run <code>npm run stats</code> to refresh · counts started 24 dec 2026</p>' +

'<h2>How many people use the app?</h2><div class="tiles">' +
  big('Today', perDay[29].n, 'devices that opened the app') + big('This week', people.week, 'since Monday') +
  big('This month', people.month, people.newMonth + ' of them new') + big('With an account', users.length, 'sync their answers') +
'</div><div class="grid">' + bars('People per day', 'devices', perDay, dayTick) +
  bars('People per week', 'devices', weeks, l => dm(l), 'by Monday') + '</div>' +
'<p class="sub">A person is a device: one phone counts once per day, week and month. Someone on phone and laptop counts twice; a cleared browser counts as new.</p>' +

'<h2>Am I close to a limit?</h2><section class="card">' + verdict + limits.map(l =>
  '<div class="row"><span>' + esc(l.name) + '</span><div class="track"><div class="fill ' + level(l.pct) + '" style="width:' + Math.min(100, l.pct) + '%"></div></div><b>' + l.pct.toFixed(1) + '%</b></div>' +
  '<p class="sub" style="margin-left:0">' + esc(l.show) + '</p>').join('') +
  '<p class="sub">Egress (5 GB), Edge Function calls (500,000) and Realtime connections (200) are only on the <a href="' + usageLink + '">Supabase usage page</a>; its API for them is not open yet.</p></section>' +

'<h2>Where are they?</h2>' + ranked('Visits by country, last 30 days', byKey('devices', since30).map(([k, n]) => [country(k), n]), 'A visit is one device on one day') +

'<h2>What do they use?</h2><div class="grid">' +
  ranked('Features, last 30 days', byKey('feature', since30).map(([k, n]) => [FEATURE[k] ?? k, n]), 'Devices that used it, per day, added up') +
  ranked('App or browser, language', [...byKey('mode', since30).map(([k, n]) => [k === 'app' ? 'Installed app' : 'Browser', n] as [string, number]),
    ...byKey('lang', since30).map(([k, n]) => [k === 'nl' ? 'Dutch' : k === 'en' ? 'English' : k, n] as [string, number])], 'Visits, last 30 days') +
  puzzleBars('Puzzles opened, last 30 days', 'puzzle', 'devices', 'per puzzle') +
  puzzleBars('Answers typed, last 30 days', 'answer', 'devices', 'shows how far people get') +
  bars('Time of day', 'opens', Array.from({ length: 24 }, (_, h) => ({ label: String(h).padStart(2, '0') + ':00', n: sum('hour', since30, String(h).padStart(2, '0')) })), (l, i) => i % 3 === 0 ? l.slice(0, 2) : '', 'app opens per hour, last 30 days') +
'</div><h2>Is the forum still busy?</h2><div class="grid">' +
  bars('Comments on roderik.net per day', 'comments', last30.map(d => ({ label: d, n: forum.find((f: any) => f.day === d)?.n ?? 0 })), dayTick) +
  bars('People commenting per day', 'people', last30.map(d => ({ label: d, n: forum.find((f: any) => f.day === d)?.authors ?? 0 })), dayTick, 'by forum name') +
'</div>' + details + '</main></html>'

const out = root + 'stats/index.html'
await Bun.write(out, html)
console.log('Wrote ' + out)
if (!process.argv.includes('--no-open')) {
  // WSL opens it in the Windows browser; elsewhere xdg-open / open
  const win = Bun.spawnSync(['wslpath', '-w', out]).stdout.toString().trim()
  try { Bun.spawn(win ? ['explorer.exe', win] : [process.platform === 'darwin' ? 'open' : 'xdg-open', out]) } catch { console.log('Open it yourself: ' + out) }
}
