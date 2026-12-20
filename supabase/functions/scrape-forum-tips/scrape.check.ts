// Live check of the scraper against roderik.net (read-only): node supabase/functions/scrape-forum-tips/scrape.check.ts
import assert from 'node:assert'
import { scrape } from './scrape.ts'

const tips = await scrape(2026)
assert(tips.length > 0, 'no comments')
assert(tips.every(t => typeof t.id === 'number' && typeof t.html === 'string'), 'bad shape')
assert(tips.filter(t => t.puzzle).length > tips.length / 2, 'most comments should have a puzzle')
console.log(`ok: ${tips.length} comments, ${tips.filter(t => t.puzzle).length} linked`)
