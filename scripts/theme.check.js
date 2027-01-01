// Checks the light and dark look in a real browser (Edge or Chrome, headless), on a fresh build:
//   node --test scripts/theme.check.js
// Set BROWSER to the browser's path when it isn't found. Nothing is sent to Supabase or roderik.net.
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { build, preview } from 'vite'

const BROWSER = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].find(p => p && existsSync(p))
const KEY = 'dr-denker-theme'
const EDITION = readFileSync('src/edition.ts', 'utf8').match(/EDITION = (\d+)/)[1]
const REF = readFileSync('src/supabase.ts', 'utf8').match(/https:\/\/(\w+)\.supabase\.co/)[1]
const [NEWEST, PREVIOUS] = JSON.parse(readFileSync('src/whats-new.json', 'utf8'))
const VERSION = NEWEST.version
const DARK = 'rgb(18, 18, 18)', LIGHT = 'rgb(245, 245, 245)'

/* --- Browser, over the DevTools protocol --- */
let url, server, browser, ws, temp
let nextId = 0
const waiting = new Map(), listeners = new Set()

const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  waiting.set(++nextId, { resolve, reject })
  ws.send(JSON.stringify({ id: nextId, method, params, sessionId }))
})

async function until(check, what) {
  for (let i = 0; i < 150; i++) {
    const value = await check()
    if (value) return value
    await new Promise(r => setTimeout(r, 100))
  }
  throw new Error(`Timed out: ${what}`)
}

// A page in its own empty profile; `device` is the device's own setting, `init` runs before the page's scripts
async function open({ device = 'light', width = 1280, height = 800, init = '', lang = 'nl' } = {}) {
  const { browserContextId } = await send('Target.createBrowserContext')
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const cmd = (method, params) => send(method, params, sessionId)
  const requests = []
  listeners.add(m => m.sessionId === sessionId && m.method === 'Network.requestWillBeSent' && requests.push(m.params.request.url))
  await cmd('Page.enable')
  await cmd('Network.enable')
  await cmd('Network.setBypassServiceWorker', { bypass: true })
  await cmd('Network.setBlockedURLs', { urls: ['*supabase.co*', '*roderik.net*'] })
  await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  await cmd('Emulation.setLocaleOverride', { locale: lang })
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(navigator, 'language', { get: () => '${lang}' });${init}` })
  const page = {
    cmd, requests,
    async eval(expression) {
      const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      return r.result.value
    },
    device: value => cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }] }),
    // Waits until the app runs; the splash may still be up
    async load() {
      await page.eval('window.__old = true').catch(() => {})
      await cmd('Page.navigate', { url })
      await until(() => page.eval(`!window.__old && !!document.querySelector('.account-avatar')`).catch(() => false), 'app start')
    },
    noSplash: () => until(() => page.eval(`!document.getElementById('splash')`), 'splash gone'),
    openMenu: () => page.eval(`document.querySelector('.account-avatar').click(); new Promise(r => setTimeout(r, 50))`),
    // Taps the Auto, Licht or Donker button
    tap: n => page.eval(`document.querySelectorAll('.theme-bar button')[${n}].click(); new Promise(r => setTimeout(r, 50))`),
    style: (selector, prop) => page.eval(`getComputedStyle(document.querySelector(${JSON.stringify(selector)}))[${JSON.stringify(prop)}]`),
    look: () => page.eval(`({ theme: document.documentElement.dataset.theme, bar: document.querySelector('meta[name="theme-color"]').content,
      page: getComputedStyle(document.querySelector('.puzzle-grid')).backgroundColor })`),
    async hover(selector) {
      const [x, y] = await page.eval(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
      await cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    },
    close: () => send('Target.disposeBrowserContext', { browserContextId })
  }
  await page.device(device)
  await page.load()
  return page
}

// The browser reports a device change on its next frame, so give it a moment
const looksLike = expected => async page => {
  for (let i = 0; i < 10 && (await page.look()).theme !== expected.theme; i++) await new Promise(r => setTimeout(r, 100))
  assert.deepEqual(await page.look(), expected)
}
const isDark = looksLike({ theme: 'dark', bar: '#121212', page: DARK })
const isLight = looksLike({ theme: 'light', bar: '#f5f5f5', page: LIGHT })

// Every look painted from the first frame on, splash included
const RECORD = `window.__frames = [];
  (function frame() {
    const s = document.getElementById('splash')
    if (document.body) __frames.push(document.documentElement.dataset.theme + ' ' + (s ? getComputedStyle(s).backgroundColor : 'no splash'))
    requestAnimationFrame(frame)
  })();`

// A signed-in player, without a server
const SESSION = `if (!sessionStorage.seeded) {
  sessionStorage.seeded = 1
  const user = { id: '00000000-0000-0000-0000-000000000000', aud: 'authenticated', role: 'authenticated', email: 'speler@example.com', app_metadata: {}, user_metadata: { display_name: 'Vrolijke Vos', emoji: '🦊', name_picked: true }, created_at: '2026-01-01T00:00:00Z' }
  const part = o => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/[+]/g, '-').replace(/[/]/g, '_')
  const exp = Math.floor(Date.now() / 1000) + 86400
  localStorage.setItem('sb-${REF}-auth-token', JSON.stringify({ access_token: part({ alg: 'HS256', typ: 'JWT' }) + '.' + part({ sub: user.id, exp }) + '.eA', refresh_token: 'x', token_type: 'bearer', expires_in: 86400, expires_at: exp, user }))
}`

// Three answers, and the What's new sheet already seen
const SOLVED = `localStorage.setItem('dr-denker-whats-new', '${VERSION}'); localStorage.setItem('dr-denker-solutions-${EDITION}', JSON.stringify([1, 2, 3].map(imageId => ({ imageId, answer: 'ABCDEFGHIJKLMNOP', timestamp: 1 }))));`

// Texts under 4.5:1 on the colours behind them. Text on a picture has its own badge or disc.
// Not counted: disabled buttons, and white on the brand green or red, which is the same in both looks.
const LOW_CONTRAST = `(() => {
  const parse = c => { const n = c.match(/[\\d.]+/g).map(Number); return n.length < 4 ? [...n, 1] : n }
  const over = (a, b) => [0, 1, 2].map(i => a[i] * a[3] + b[i] * (1 - a[3]))
  const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
  const behind = el => { if (!el) return [255, 255, 255]; const c = parse(getComputedStyle(el).backgroundColor); return c[3] === 1 ? c.slice(0, 3) : over(c, behind(el.parentElement)) }
  const low = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let count = 0
  while (walk.nextNode()) {
    const el = walk.currentNode.parentElement
    if (!walk.currentNode.data.trim() || !el.getClientRects().length || !el.closest('#splash, .puzzle-grid, .menu, .sheet, .install-banner, .sync-hint, .offline-toast, .zoom-view, .crossword-overlay, .tips-view, .story-overlay') || getComputedStyle(el).opacity === '0' || el.closest(':disabled') || ['STYLE', 'SCRIPT'].includes(el.tagName)) continue
    count++
    const bg = behind(el)
    if (['76,175,80', '244,67,54'].includes(bg.join()) && getComputedStyle(el).color === 'rgb(255, 255, 255)') continue
    // A faded block (a puzzle without tips) fades into the dark page
    const faded = el.closest('details'), fade = c => faded ? over([...c, +getComputedStyle(faded).opacity], [18, 18, 18]) : c
    const [a, b] = [lum(fade(over(parse(getComputedStyle(el).color), bg))), lum(fade(bg))].sort((x, y) => y - x)
    const ratio = (a + 0.05) / (b + 0.05)
    if (ratio < 4.5) low.push(walk.currentNode.data.trim() + ' ' + ratio.toFixed(2))
  }
  for (const el of document.querySelectorAll('.sheet input')) for (const part of [null, '::placeholder']) {
    const bg = behind(el), [a, b] = [lum(over(parse(getComputedStyle(el, part).color), bg)), lum(bg)].sort((x, y) => y - x)
    if ((a + 0.05) / (b + 0.05) < 4.5) low.push('input ' + (part ?? 'text') + ' ' + ((a + 0.05) / (b + 0.05)).toFixed(2))
  }
  return { low, count }
})()`

// White or nearly white boxes in what opens on top of the overview
const WHITE_PANELS = `[...document.querySelectorAll('.sheet, .sheet *, .install-banner, .install-banner *, .sync-hint, .sync-hint *, .offline-toast, .offline-toast *, .update-toast, .update-toast *, .zoom-view, .zoom-view *, .crossword-overlay, .crossword-overlay *, .tips-view, .tips-view *')]
  .filter(el => { const [r, g, b, a = 1] = getComputedStyle(el).backgroundColor.match(/[\\d.]+/g).map(Number); return a > 0.5 && Math.min(r, g, b) > 200 }).map(el => el.className)`

/* --- Everything that opens on top of the overview; `box` shows when it is open --- */
const PENDING = `localStorage.setItem('pendingSignIn', JSON.stringify({ id: 'x', secret: 'x', email: 'speler@example.com', at: Date.now() }));`
// The server says there is a newer build than this one
const NEW_BUILD = `{ const real = fetch; window.fetch = (u, o) => String(u).includes('version.json') ? Promise.resolve(new Response('{"build":"newer"}')) : real(u, o) }`
const goOffline = page => page.cmd('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
const menuItem = text => async page => {
  await page.openMenu()
  await page.eval(`[...document.querySelectorAll('.menu > button')].find(b => b.textContent.includes('${text}')).click()`)
}
const ON_TOP = {
  'sign-in': { box: '.sheet input[type="email"]', open: menuItem('Inloggen') },
  'sign-in that fails offline, with the offline message': {
    box: '.sheet .error', also: '.offline-toast',
    async open(page) {
      await menuItem('Inloggen')(page)
      await goOffline(page)
      await until(() => page.eval(`!!document.querySelector('.sheet input')`), 'sign-in')
      await page.eval(`{ const i = document.querySelector('.sheet input'); i.value = 'speler@example.com'; i.dispatchEvent(new Event('input')) } new Promise(r => setTimeout(r, 50))`)
      await page.eval(`document.querySelector('.sheet .primary').click()`)
    }
  },
  'sign-in picked up again after a reload': { init: PENDING, box: '.sheet .code', also: '.sheet .links', open: page => page.load() },
  'choose a name': { init: SESSION, box: '.sheet .choice', open: menuItem('Andere naam') },
  "what's new": { box: '.sheet h3', open: menuItem('Wat is er nieuw') },
  about: { box: '.sheet .about', open: menuItem('Over deze app') },
  'install banner': { box: '.install-banner', open: page => page.eval(`window.__installPrompt = {}; window.dispatchEvent(new Event('installprompt-ready'))`) },
  'sync hint': { box: '.sync-hint', open: async () => {} },
  'update message': { init: NEW_BUILD, box: '.update-toast', open: async () => {} }
}
/* --- The opened puzzle, answer sheet, tips page and story --- */
// Two tips and a reply for puzzle 1; the other puzzles have none
const TIPS = `localStorage.setItem('dr-denker-forum-tips', JSON.stringify({ fullAt: Date.now(), tips: [
  { id: 1, parent: 0, author: 'Anna', date: '2026-12-26T10:00:00', text: 'Kijk goed naar de hoed.', puzzle: 1 },
  { id: 2, parent: 1, author: 'Bram', date: '2026-12-26T11:00:00', text: 'Dank je!', puzzle: 1 },
  { id: 3, parent: 0, author: '', date: '2026-12-27T10:00:00', text: 'Denk aan een plaats.', puzzle: 1 }] }));`
const NO_STORY = `{ const real = fetch; window.fetch = (u, o) => String(u).includes('story-') ? Promise.reject(new TypeError('blocked')) : real(u, o) }`
const SEEN = `localStorage.setItem('dr-denker-whats-new', '${VERSION}');`
const click = selector => page => page.eval(`document.querySelector('${selector}').click(); new Promise(r => setTimeout(r, 400))`)
const puzzle = n => click(`.grid-item:nth-child(${n}) .puzzle-image`)
// Opens the pill of a puzzle, types an answer and submits it
const answer = (n, text) => async page => {
  await puzzle(n)(page)
  await click('.solution-pill')(page)
  await page.eval(`{ const i = document.querySelector('.pill-field input'); i.value = ${text} || 'A'.repeat(i.maxLength); i.dispatchEvent(new Event('input')) } new Promise(r => setTimeout(r, 50))`)
  await page.eval(`document.querySelector('.pill-check').click(); new Promise(r => setTimeout(r, 400))`)
}
const SCREENS = {
  'opened puzzle with an answer': { init: SOLVED + TIPS, box: '.zoom-view .tile.key', also: '.thumbnail-letter', open: puzzle(1) },
  'opened puzzle without an answer': { init: SOLVED, box: '.zoom-view .badge-dark', open: puzzle(4) },
  'answer pill, open': { init: SOLVED, box: '.letter-box.filled', open: async page => { await puzzle(1)(page); await click('.solution-pill')(page) } },
  'answer pill, right': { init: SOLVED, box: '.pill-message.success', open: answer(4, `''`) },
  'answer pill, wrong': { init: SOLVED, box: '.pill-message.error', open: answer(4, `'A'`) },
  'tips sheet': { init: SOLVED + TIPS, box: '.tips-sheet:not(.closed) .replies', open: async page => { await puzzle(1)(page); await click('.tips-tab')(page); await click('.tips-sheet .toggle')(page) } },
  'tips sheet without tips': { init: SOLVED, box: '.tips-sheet:not(.closed) .tips-list .muted', open: async page => { await puzzle(4)(page); await click('.tips-tab')(page) } },
  'answer sheet, empty': { init: SEEN, box: '.answer-box', open: click('.dock-progress') },
  'answer sheet, filled': { init: SOLVED, box: '.answer-box.solution-index.filled', open: click('.dock-progress') },
  'tips page': { init: SOLVED + TIPS, box: '.tips-view .replies', open: async page => { await click('.dock-btn:last-child')(page); await click('.tips-view summary')(page); await click('.tips-view .toggle')(page) } },
  story: { init: SEEN, box: '.newspaper .info', open: click('.dock-btn') },
  'story that fails to load': { init: SEEN + NO_STORY, box: '.story-error', open: click('.dock-btn') }
}
async function openOnTop(page, { box, also, open }) {
  await open(page)
  for (const s of [box, also]) if (s) await until(() => page.eval(`!!document.querySelector('${s}')`), s)
}

before(async () => {
  assert(BROWSER, 'No Edge or Chrome found: set BROWSER to its path')
  temp = mkdtempSync(join(tmpdir(), 'dr-denker-theme-'))
  const outDir = process.env.DIST ?? join(temp, 'dist')
  if (!process.env.DIST) await build({ logLevel: 'error', build: { outDir, emptyOutDir: true } })
  server = await preview({ logLevel: 'error', build: { outDir }, preview: { port: 4199, host: '127.0.0.1' } })
  url = `http://127.0.0.1:${server.httpServer.address().port}/dr-denker-app/`
  browser = spawn(BROWSER, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${join(temp, 'profile')}`, '--no-first-run', 'about:blank'])
  const address = await new Promise((resolve, reject) => {
    let log = ''
    browser.stderr.on('data', d => { const m = (log += d).match(/ws:\/\/\S+/); if (m) resolve(m[0]) })
    browser.on('exit', () => reject(new Error('The browser stopped: ' + log)))
  })
  ws = new WebSocket(address)
  await new Promise(r => ws.addEventListener('open', r))
  ws.addEventListener('message', e => {
    const m = JSON.parse(e.data)
    if (!m.id) return listeners.forEach(l => l(m))
    const { resolve, reject } = waiting.get(m.id)
    waiting.delete(m.id)
    m.error ? reject(new Error(m.error.message)) : resolve(m.result)
  })
})

after(async () => {
  if (ws) {
    const gone = new Promise(r => browser.on('exit', r))
    await send('Browser.close').catch(() => {})
    await gone
  }
  await server?.close()
  rmSync(temp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
})

const check = (name, options, run) => test(name, async () => {
  const page = await open(options)
  try { await run(page) } finally { await page.close() }
})

describe('theme', { concurrency: 4 }, () => {
/* --- Switching --- */
check('no choice: dark on a dark device, and it follows a live change', { device: 'dark' }, async page => {
  await isDark(page)
  await page.device('light')
  await isLight(page)
  await page.device('dark')
  await isDark(page)
})

check('no choice: light on a light device', { device: 'light' }, isLight)

for (const [who, init] of [['signed out', ''], ['signed in', SESSION]]) {
  check(`menu block, ${who}: last in the menu, three equal buttons, starts on Auto`, { init }, async page => {
    await page.openMenu()
    assert.equal(await page.eval(`!!document.querySelector('.menu .who')`), who === 'signed in')
    const block = await page.eval(`(() => {
      const t = [...document.querySelector('.menu').children].filter(e => !e.matches('.sa-edge')).at(-1), b = [...t.querySelectorAll('button')]
      return { label: document.getElementById(t.getAttribute('aria-labelledby')).textContent, role: t.getAttribute('role'), before: t.previousElementSibling.textContent,
        line: getComputedStyle(t).borderTopWidth, texts: b.map(x => x.textContent), roles: b.map(x => x.getAttribute('role')), checked: b.map(x => x.getAttribute('aria-checked')),
        widths: new Set(b.map(x => Math.round(x.getBoundingClientRect().width))).size }
    })()`)
    assert.deepEqual(block, { label: '🌗 Weergave', role: 'group', before: '💡 Over deze app', line: '1px', texts: ['Auto', 'Licht', 'Donker'],
      roles: Array(3).fill('menuitemradio'), checked: ['true', 'false', 'false'], widths: 1 })
  })
}

for (const [width, height] of [[740, 360], [667, 375], [740, 320]]) for (const [who, init] of [['signed out', ''], ['signed in', SESSION]]) {
  check(`phone held sideways, ${width}x${height}, ${who}: the menu scrolls to the three buttons and they can be tapped`, { width, height, init: SEEN + init }, async page => {
    await page.noSplash()
    await page.openMenu()
    assert(await page.eval(`document.querySelector('.menu').getBoundingClientRect().bottom <= innerHeight`))
    const [x, y] = await page.eval(`(() => { const r = document.querySelector('.menu').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()`)
    await page.cmd('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: 1000 })
    await until(() => page.eval(`(() => { const m = document.querySelector('.menu'); return m.scrollTop + m.clientHeight >= m.scrollHeight - 1 })()`), 'scrolled down')
    for (const [n, theme] of [[2, 'dark'], [1, 'light'], [0, 'light']]) {
      const at = await page.eval(`(() => { const r = document.querySelectorAll('.theme-bar button')[${n}].getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, bottom: r.bottom } })()`)
      assert(at.bottom <= height)
      for (const type of ['mousePressed', 'mouseReleased']) await page.cmd('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 })
      await until(() => page.eval(`document.querySelectorAll('.theme-bar button')[${n}].getAttribute('aria-checked') === 'true' && document.documentElement.dataset.theme === '${theme}'`), theme)
    }
  })
}

check('the menu shows no scroll arrow when it fits', { init: SEEN }, async page => {
  await page.openMenu()
  await new Promise(r => setTimeout(r, 300))
  assert.equal(await page.eval(`document.querySelector('.menu').matches('.more-up, .more-down')`), false)
})

check('menu block in English', { lang: 'en' }, async page => {
  await page.openMenu()
  assert.equal(await page.eval(`document.querySelector('.theme').innerText.replace(/\\s+/g, ' ')`), '🌗 Appearance Auto Light Dark')
})

check('active button: surface background, 2px green ring, bold', {}, async page => {
  await page.openMenu()
  for (const [n, surface] of [[0, 'rgb(255, 255, 255)'], [1, 'rgb(255, 255, 255)'], [2, 'rgb(30, 30, 30)']]) {
    await page.tap(n)
    const active = '.theme-bar button[aria-checked="true"]'
    assert.equal(await page.eval(`[...document.querySelectorAll('.theme-bar button')].findIndex(b => b.matches('${active}'))`), n)
    assert.equal(await page.style(active, 'backgroundColor'), surface)
    assert.equal(await page.style(active, 'boxShadow'), 'rgb(76, 175, 80) 0px 0px 0px 2px')
    assert.equal(await page.style(active, 'fontWeight'), '700')
  }
})

check('a tap changes the look at once, the menu stays open, a choice beats the device and Auto follows it again', { device: 'light' }, async page => {
  await page.openMenu()
  await page.tap(2)
  await isDark(page)
  await page.device('dark')
  await page.tap(1)
  await isLight(page)
  for (const device of ['light', 'dark']) {
    await page.device(device)
    await new Promise(r => setTimeout(r, 300))
    await isLight(page)
  }
  await page.tap(0)
  await isDark(page)
  await page.device('light')
  await isLight(page)
  assert.equal(await page.eval(`localStorage.getItem('${KEY}')`), null)
  assert(await page.eval(`!!document.querySelector('.menu')`))
})

for (const [n, choice, device, background] of [[2, 'dark', 'light', DARK], [1, 'light', 'dark', LIGHT]]) {
  check(`saved choice ${choice} on a ${device} device: a reload never shows the other look`, { device, init: RECORD }, async page => {
    await page.openMenu()
    await page.tap(n)
    await page.load()
    await page.noSplash()
    await (choice === 'dark' ? isDark : isLight)(page)
    const frames = await page.eval('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r([...new Set(__frames)]))))')
    assert.deepEqual(frames.toSorted(), [`${choice} no splash`, `${choice} ${background}`])
    await page.openMenu()
    assert.equal(await page.eval(`document.querySelectorAll('.theme-bar button')[${n}].getAttribute('aria-checked')`), 'true')
  })
}

check('the choice survives signing out and is not sent anywhere', { init: SESSION }, async page => {
  await page.openMenu()
  page.requests.length = 0
  await page.tap(2)
  assert.deepEqual(page.requests.filter(r => !r.startsWith(url)), []) // the app's own files may still be loading
  await page.eval(`[...document.querySelectorAll('.menu > button')].find(b => b.textContent.includes('Afmelden')).click()`)
  await until(() => page.eval(`document.querySelector('.account-avatar').matches('.out')`), 'signed out')
  await isDark(page)
  await page.load()
  await isDark(page)
  assert.equal(await page.eval(`localStorage.getItem('${KEY}')`), 'dark')
})

check('first visit: no "Wat is er nieuw" sheet and no saved theme', { device: 'dark' }, async page => {
  await page.noSplash()
  assert.equal(await page.eval(`localStorage.getItem('${KEY}')`), null)
  assert.equal(await page.eval(`document.body.innerText.includes('Wat is er nieuw')`), false)
})

check('storage blocked: follows the device, and a tap still works', { device: 'dark', init: `for (const f of ['getItem', 'setItem', 'removeItem']) {
  const real = Storage.prototype[f]
  Storage.prototype[f] = function (key, ...rest) { if (key === '${KEY}') throw new Error('blocked'); return real.call(this, key, ...rest) }
}` }, async page => {
  await isDark(page)
  await page.openMenu()
  await page.tap(1)
  await isLight(page)
})

check('an unknown saved value counts as Auto', { device: 'dark', init: `localStorage.setItem('${KEY}', 'purple')` }, async page => {
  await isDark(page)
  await page.openMenu()
  assert.equal(await page.eval(`document.querySelector('.theme-bar [aria-checked="true"]').textContent`), 'Auto')
})

/* --- Look --- */
for (const width of [360, 1280]) {
  check(`dark splash, overview and menu are readable at ${width}px`, { device: 'dark', width, init: SESSION + SOLVED }, async page => {
    assert.equal(await page.style('#splash', 'backgroundColor'), DARK)
    assert.equal(await page.style('#splash h1', 'color'), 'rgb(236, 236, 236)')
    assert.match(await page.style('#splash img', 'filter'), /drop-shadow/)
    const readable = async () => {
      const { low, count } = await page.eval(LOW_CONTRAST)
      assert(count > 40)
      assert.deepEqual(low, [])
    }
    await readable()
    await page.noSplash()
    for (const s of ['.top-bar', '.dock', '.grid-item', '.key-letter']) assert.equal(await page.style(s, 'backgroundColor'), 'rgb(30, 30, 30)', s)
    await page.openMenu()
    for (const state of ['ok', 'sync', 'off']) {
      await page.eval(`document.querySelector('.menu .state').className = 'state ${state}'`)
      await readable()
    }
    await page.eval(`[...document.querySelectorAll('.menu > button')].find(b => b.textContent.includes('Afmelden')).click()`)
    await until(() => page.eval(`document.querySelector('.account-avatar').matches('.out')`), 'signed out')
    await page.openMenu()
    assert.equal(await page.style('.menu', 'backgroundColor'), 'rgb(30, 30, 30)')
    await readable()
  })
}

check('dark pictures: 84%, full while the card is hovered, solved ones blurred until the picture is hovered', { device: 'dark', init: SOLVED }, async page => {
  await page.noSplash()
  const filter = n => page.style(`.grid-item:nth-child(${n}) .puzzle-image`, 'filter')
  assert.equal(await filter(4), 'brightness(0.84)')
  assert.equal(await filter(1), 'blur(1.5px) brightness(0.84)')
  await page.hover('.grid-item:nth-child(4) .puzzle-image')
  assert.equal(await filter(4), 'none')
  await page.hover('.grid-item:nth-child(1) .badge-container')
  assert.equal(await filter(1), 'blur(1.5px)')
  await page.hover('.grid-item:nth-child(1) .puzzle-image')
  assert.equal(await filter(1), 'blur(0px)')
})

check('the light look keeps its colours', { init: SOLVED }, async page => {
  await page.noSplash()
  await page.openMenu()
  const white = 'rgb(255, 255, 255)'
  for (const [selector, prop, value] of [
    ['.top-bar', 'backgroundColor', white], ['.dock', 'backgroundColor', white], ['.dock', 'outlineColor', 'rgba(0, 0, 0, 0)'], ['.dock-btn', 'color', 'rgb(25, 118, 210)'],
    ['.grid-item', 'backgroundColor', white], ['.key-letter', 'backgroundColor', white], ['.key-letter', 'color', 'rgb(27, 94, 32)'],
    ['.grid-item:nth-child(1) .puzzle-image', 'filter', 'blur(1.5px)'], ['.grid-item:nth-child(4) .puzzle-image', 'filter', 'none'],
    ['.menu', 'backgroundColor', white], ['.menu > button', 'color', white], ['.account-avatar .dot', 'borderTopColor', white]
  ]) assert.equal(await page.style(selector, prop), value, `${selector} ${prop}`)
})

for (const width of [360, 1280]) for (const [name, item] of Object.entries(ON_TOP)) {
  check(`dark at ${width}px, readable and no white panel: ${name}`, { device: 'dark', width, init: item.init }, async page => {
    await openOnTop(page, item)
    const { low, count } = await page.eval(LOW_CONTRAST)
    assert(count > 40)
    assert.deepEqual(low, [])
    assert.deepEqual(await page.eval(WHITE_PANELS), name === 'update message' ? ['toast-reload'] : [])
  })
}

const WHITE = 'rgb(255, 255, 255)', BLUE = 'rgb(25, 118, 210)', GREY = 'rgb(51, 51, 51)'
for (const [name, colours] of Object.entries({
  'sign-in that fails offline, with the offline message': [
    ['.sheet-backdrop', 'backgroundColor', 'rgba(0, 0, 0, 0.4)'], ['.sheet', 'backgroundColor', WHITE], ['.sheet', 'outlineColor', 'rgba(0, 0, 0, 0)'],
    ['.sheet input', 'backgroundColor', WHITE], ['.sheet input', 'color', 'rgb(0, 0, 0)'], ['.sheet .error', 'color', 'rgb(198, 40, 40)'], ['.offline-toast', 'backgroundColor', GREY]],
  'sign-in picked up again after a reload': [['.sheet .links button', 'color', BLUE]],
  'choose a name': [['.choice:not(.on)', 'backgroundColor', LIGHT], ['.dice', 'backgroundColor', WHITE]],
  about: [['.about .link', 'color', BLUE], ['.about .story', 'color', BLUE]],
  'install banner': [['.install-banner', 'backgroundColor', WHITE]],
  'sync hint': [['.sync-hint', 'backgroundColor', GREY]],
  'update message': [['.update-toast', 'backgroundColor', 'rgb(76, 175, 80)'], ['.toast-reload', 'backgroundColor', WHITE]]
})) {
  check(`the light look keeps its colours: ${name}`, { init: ON_TOP[name].init }, async page => {
    await openOnTop(page, ON_TOP[name])
    for (const [selector, prop, value] of colours) assert.equal(await page.style(selector, prop), value, `${selector} ${prop}`)
  })
}

for (const width of [360, 1280]) for (const [name, item] of Object.entries(SCREENS)) {
  check(`dark at ${width}px, readable and no white panel: ${name}`, { device: 'dark', width, init: item.init }, async page => {
    await page.noSplash()
    await openOnTop(page, item)
    const { low, count } = await page.eval(LOW_CONTRAST)
    assert(count > 40)
    assert.deepEqual(low, [])
    assert.deepEqual(await page.eval(WHITE_PANELS), [])
    for (const s of ['.zoom-image', '.thumbnail', '.tips-view summary img']) if (await page.eval(`!!document.querySelector('${s}')`)) assert.equal(await page.style(s, 'filter'), 'none', s)
  })
}

for (const width of [360, 1280]) for (const name of ['story', 'story that fails to load', 'answer sheet, filled']) {
  const story = name !== 'answer sheet, filled'
  check(`dark at ${width}px: ${name} has ${story ? 'light paper, dark ink and ' : ''}a dark bar, and an edge only above 768px`, { device: 'dark', width, init: SCREENS[name].init }, async page => {
    await page.noSplash()
    await openOnTop(page, SCREENS[name])
    const view = story ? '.story' : '.crossword'
    assert.equal(await page.style(view + '-header', 'backgroundColor'), 'rgb(38, 38, 38)')
    assert.equal(await page.style(view + '-container', 'outlineStyle'), width > 768 ? 'solid' : 'none')
    if (!story) return
    assert.equal(await page.style('.story-content', 'backgroundColor'), 'rgb(220, 215, 203)')
    assert.equal(await page.style(name === 'story' ? '.newspaper' : '.story-error', 'color'), 'rgb(29, 27, 24)')
  })
}

for (const [name, colours] of Object.entries({
  'opened puzzle with an answer': [['.zoom-view', 'backgroundColor', GREY], ['.thumbnail-carousel', 'backgroundColor', GREY], ['.thumbnail-carousel', 'borderTopColor', 'rgb(68, 68, 68)'],
    ['.tile:not(.key)', 'backgroundColor', WHITE], ['.tile:not(.key)', 'borderTopColor', 'rgb(189, 189, 189)'], ['.tile.key', 'backgroundColor', 'rgb(76, 175, 80)'], ['.tile.key', 'color', WHITE],
    ['.thumbnail-letter', 'backgroundColor', WHITE], ['.thumbnail-letter', 'color', 'rgb(0, 0, 0)'], ['.thumbnail-number', 'backgroundColor', 'rgba(0, 0, 0, 0.75)'],
    ['.solution-pill', 'backgroundColor', WHITE], ['.solution-pill', 'color', 'rgb(69, 160, 73)']],
  'tips sheet': [['.tips-sheet', 'backgroundColor', WHITE], ['.tips-tab', 'backgroundColor', WHITE], ['.ask-btn', 'backgroundColor', WHITE], ['.ask-btn', 'color', 'rgb(69, 160, 73)'], ['.reply-link', 'color', BLUE]],
  'answer sheet, filled': [['.crossword-container', 'backgroundColor', WHITE], ['.crossword-container', 'outlineColor', 'rgba(0, 0, 0, 0)'], ['.crossword-header', 'backgroundColor', LIGHT], ['.crossword-footer', 'backgroundColor', LIGHT],
    ['.answer-box:not(.filled, .solution-index)', 'backgroundColor', WHITE], ['.answer-box.solution-index.filled', 'color', 'rgb(27, 94, 32)']],
  'tips page': [['.tips-view header', 'backgroundColor', WHITE], ['.tips-view details', 'backgroundColor', WHITE], ['.tips-view details.empty', 'opacity', '0.55'], ['.go-btn', 'color', BLUE], ['.forum-link', 'color', BLUE]],
  story: [['.story-header', 'backgroundColor', LIGHT], ['.story-content', 'backgroundColor', 'rgb(244, 239, 228)'], ['.newspaper', 'columnRuleColor', 'rgb(207, 198, 180)'], ['.newspaper .info', 'backgroundColor', 'rgb(251, 248, 241)']]
})) {
  check(`the light look keeps its colours: ${name}`, { init: SCREENS[name].init }, async page => {
    await page.noSplash()
    await openOnTop(page, SCREENS[name])
    for (const [selector, prop, value] of colours) assert.equal(await page.style(selector, prop), value, `${selector} ${prop}`)
  })
}

check('the thumbnail numbers and the line where the loop starts are the same in the dark', { device: 'dark', init: SOLVED }, async page => {
  await page.noSplash()
  await puzzle(1)(page)
  assert.equal(await page.style('.thumbnail-number', 'backgroundColor'), 'rgba(0, 0, 0, 0.75)')
  assert.equal(await page.eval(`getComputedStyle(document.querySelector('.loop-start'), '::before').backgroundColor`), WHITE)
})

check('a returning player gets the newest "Wat is er nieuw" entry', { init: `localStorage.setItem('dr-denker-whats-new', '${PREVIOUS.version}')` }, async page => {
  await page.noSplash()
  const text = await page.eval(`document.querySelector('.sheet').innerText`)
  for (const part of [VERSION, NEWEST.nl[0]]) assert(text.includes(part), part)
})

check('the arrow of the sync hint has the colour of the hint', { device: 'dark' }, async page => {
  assert.equal(await page.style('.sync-hint', 'backgroundColor'), 'rgb(61, 61, 61)')
  assert.equal(await page.eval(`getComputedStyle(document.querySelector('.sync-hint'), '::before').backgroundColor`), 'rgb(61, 61, 61)')
})
})
