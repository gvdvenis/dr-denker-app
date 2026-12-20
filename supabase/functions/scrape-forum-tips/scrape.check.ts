// Live check of the scraper against roderik.net (read-only): node supabase/functions/scrape-forum-tips/scrape.check.ts
import assert from 'node:assert'
import { scrape } from './scrape.ts'

const all = (await scrape(2026))!
assert(all.full && all.tips.length > 0, 'no comments')
assert(all.tips.every(t => typeof t.id === 'number' && typeof t.html === 'string'), 'bad shape')
assert(all.tips.filter(t => t.puzzle).length > all.tips.length / 2, 'most comments should have a puzzle')
assert(all.pageModified, 'page has no Last-Modified')

// Incremental, pretending we lack the newest 3 comments: they come back with the same puzzles
const byDate = [...all.tips].sort((a, b) => a.date.localeCompare(b.date))
const have = byDate.slice(0, -3), missing = byDate.slice(-3)
const inc = (await scrape(2026, { postId: all.postId, since: have[have.length - 1].date, known: have }))!
assert(!inc.full, 'should be incremental')
for (const t of missing) assert.deepStrictEqual(inc.tips.find(x => x.id === t.id), t, `comment ${t.id} differs`)
assert(inc.tips.length < 20, 'incremental fetched too much')

// Unchanged page: nothing fetched beyond the 304
assert.strictEqual(await scrape(2026, { postId: all.postId, since: byDate.at(-1)!.date, pageModified: all.pageModified!, known: all.tips }), null)
console.log(`ok: ${all.tips.length} comments, ${all.tips.filter(t => t.puzzle).length} linked; incremental ${inc.tips.length}; unchanged page -> 304`)
