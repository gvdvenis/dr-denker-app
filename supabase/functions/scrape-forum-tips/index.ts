// Copies roderik.net's Dr. Denker comments into the forum_tips table. pg_cron calls it every 5 minutes
// (supabase/migrations/*_forum_tips.sql) with the x-cron-secret header; deploy with --no-verify-jwt.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { scrape } from './scrape.ts'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

Deno.serve(async req => {
  const secret = Deno.env.get('CRON_SECRET')
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Forbidden', { status: 403 })

  // The puzzle runs December to January: in January it is still last year's edition
  const now = new Date()
  const edition = now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear()

  try {
    const tips = await scrape(edition)
    if (!tips.length) return new Response('No comments found, table left as it is', { status: 502 })
    const { error } = await db.from('forum_tips').upsert(tips)
    if (error) throw error
    // Comments removed on the forum (and last edition's) go too
    const { error: delError } = await db.from('forum_tips').delete().not('id', 'in', `(${tips.map(t => t.id)})`)
    if (delError) throw delError
    return new Response(`${tips.length} comments, ${tips.filter(t => t.puzzle).length} linked to a puzzle`)
  } catch (err) {
    console.error(err)
    return new Response(String((err as Error).message ?? err), { status: 500 })
  }
})
