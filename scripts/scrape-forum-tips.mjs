// Writes forum-tips.json: the comments on roderik.net's Dr. Denker post, each with the puzzle it is about.
// The WordPress JSON API has the comments but not the "Rebusnummer" each was filed under; that number only
// shows in the post's HTML (<strong>rebuspuzzel N</strong>), so both are read.
// Usage: node scripts/scrape-forum-tips.mjs [output path, default public/forum-tips.json]
import { readFileSync, writeFileSync } from 'fs'

const EDITION = readFileSync(new URL('../src/edition.ts', import.meta.url), 'utf8').match(/EDITION = (\d+)/)[1]
const SLUG = `dr-denker-kerstpuzzel-${EDITION}`
const SITE = 'https://roderik.net'
const out = process.argv[2] ?? new URL('../public/forum-tips.json', import.meta.url)

const get = async url => {
  const r = await fetch(url, { headers: { 'User-Agent': 'dr-denker-app tips reader' } })
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return r
}

const [post] = await (await get(`${SITE}/wp-json/wp/v2/posts?slug=${SLUG}&_fields=id,link`)).json()
if (!post) throw new Error(`No post ${SLUG} on ${SITE}`)

const comments = []
for (let p = 1, total = 1; p <= total; p++) {
  const r = await get(`${SITE}/wp-json/wp/v2/comments?post=${post.id}&per_page=100&page=${p}&_fields=id,parent,author_name,date,content`)
  total = Number(r.headers.get('X-WP-TotalPages') ?? 1)
  comments.push(...(await r.json()))
}

// Each '<li id="comment-N"' chunk starts with that comment's own text, so its tag is the first one in it
const html = await (await get(post.link)).text()
const puzzleOf = new Map()
for (const chunk of html.split('<li id="comment-').slice(1)) {
  const own = chunk.split('<li ')[0]
  const m = own.match(/^(\d+)"[\s\S]*?comment-content">\s*<p><strong>rebuspuzzel (\d+)<\/strong>/)
  if (m) puzzleOf.set(Number(m[1]), Number(m[2]))
}

// Replies are often filed without a number: they belong to their thread's top comment
const byId = new Map(comments.map(c => [c.id, c]))
const root = c => (c.parent && byId.has(c.parent) ? root(byId.get(c.parent)) : c)
const tips = comments.map(c => ({
  id: c.id,
  parent: c.parent,
  author: c.author_name,
  date: c.date,
  html: c.content.rendered,
  puzzle: puzzleOf.get(c.id) ?? puzzleOf.get(root(c).id) ?? null,
}))

writeFileSync(out, JSON.stringify(tips))
console.log(`${tips.length} comments, ${tips.filter(t => t.puzzle).length} linked to a puzzle`)
