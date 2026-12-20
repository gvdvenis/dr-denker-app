// The comments on roderik.net's Dr. Denker post, each with the puzzle it is about.
// The WordPress JSON API has the comments but not the "Rebusnummer" each was filed under; that number only
// shows in the post's HTML (<strong>rebuspuzzel N</strong>), so both are read.
export interface Tip { id: number; parent: number; author: string; date: string; html: string; puzzle: number | null }

// What the last run left behind. With `since` (the newest comment date we have) a run is incremental: it asks
// the page with If-Modified-Since (their cache answers 304 when nothing changed) and only then the API for
// comments after `since`. Without it, everything is fetched. WordPress can't list edited or removed comments,
// so the caller does a full run now and then.
export interface Previous {
  postId?: number
  pageModified?: string
  since?: string
  known?: { id: number; parent: number; puzzle: number | null }[]
}

export interface Result { tips: Tip[]; full: boolean; postId: number; pageModified: string | null }

const SITE = 'https://roderik.net'

const get = async (url: string, headers: Record<string, string> = {}) => {
  const r = await fetch(url, { headers: { 'User-Agent': 'dr-denker-app tips reader', ...headers } })
  if (!r.ok && r.status !== 304) throw new Error(`${url}: ${r.status}`)
  return r
}

// null: the page has not changed since the last run
export async function scrape(edition: number, prev: Previous = {}): Promise<Result | null> {
  const slug = `dr-denker-kerstpuzzel-${edition}`
  const full = !prev.since
  let postId = prev.postId
  if (!postId) {
    const [post] = await (await get(`${SITE}/wp-json/wp/v2/posts?slug=${slug}&_fields=id`)).json()
    if (!post) throw new Error(`No post ${slug} on ${SITE}`)
    postId = post.id as number
  }

  const page = await get(`${SITE}/${slug}/`, !full && prev.pageModified ? { 'If-Modified-Since': prev.pageModified } : {})
  if (page.status === 304) return null
  const html = await page.text()

  // A minute of overlap, so a comment posted in the same second as our newest is not missed (upsert drops doubles)
  const after = full ? '' : `&after=${new Date(Date.parse(prev.since + 'Z') - 60_000).toISOString().slice(0, 19)}`
  const comments: { id: number; parent: number; author_name: string; date: string; content: { rendered: string } }[] = []
  for (let p = 1, total = 1; p <= total; p++) {
    const r = await get(`${SITE}/wp-json/wp/v2/comments?post=${postId}&per_page=100&page=${p}&_fields=id,parent,author_name,date,content${after}`)
    total = Number(r.headers.get('X-WP-TotalPages') ?? 1)
    comments.push(...(await r.json()))
  }

  // Each '<li id="comment-N"' chunk starts with that comment's own text, so its tag is the first one in it
  const tagged = new Map<number, number>()
  for (const chunk of html.split('<li id="comment-').slice(1)) {
    const own = chunk.split('<li ')[0]
    const m = own.match(/^(\d+)"[\s\S]*?comment-content">\s*<p><strong>rebuspuzzel (\d+)<\/strong>/)
    if (m) tagged.set(Number(m[1]), Number(m[2]))
  }

  // Replies are often filed without a number: they belong to the puzzle of the comment they answer
  const parentOf = new Map<number, number>()
  const known = new Map<number, number | null>()
  for (const k of prev.known ?? []) { parentOf.set(k.id, k.parent); known.set(k.id, k.puzzle) }
  for (const c of comments) parentOf.set(c.id, c.parent)
  const puzzle = (id: number, depth = 0): number | null => {
    const own = tagged.get(id) ?? (comments.some(c => c.id === id) ? undefined : known.get(id))
    if (own != null) return own
    const parent = parentOf.get(id)
    return parent && depth < 50 ? puzzle(parent, depth + 1) : null
  }

  const tips = comments.map(c => ({
    id: c.id,
    parent: c.parent,
    author: c.author_name,
    date: c.date,
    html: c.content.rendered,
    puzzle: puzzle(c.id),
  }))
  return { tips, full, postId, pageModified: page.headers.get('Last-Modified') }
}
