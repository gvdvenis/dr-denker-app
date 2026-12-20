// Copies roderik.net's Dr. Denker comments into the forum_tips table. It is started by start_forum_scrape()
// (see supabase/migrations/*_forum_tips_activity.sql) with the x-cron-secret header; deploy with --no-verify-jwt.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { scrape } from './scrape.ts'

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
// WordPress can't list edited, removed or late-approved (moderated) comments, so everything is fetched again
// this often; runs only happen while the tips are in use, so this is at most twice an hour of activity
const FULL_AGE = 30 * 60 * 1000

Deno.serve(async req => {
  const secret = Deno.env.get('CRON_SECRET')
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Forbidden', { status: 403 })

  // The puzzle runs December to January: in January it is still last year's edition
  const now = new Date()
  const edition = now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear()

  try {
    const { data: state, error: stateError } = await db.from('forum_tips_state').select().eq('id', 1).single()
    if (stateError) throw stateError
    const full = state.edition !== edition || !state.full_at || Date.now() - Date.parse(state.full_at) > FULL_AGE
    const { data: known, error: knownError } = full
      ? { data: [], error: null }
      : await db.from('forum_tips').select('id,parent,puzzle,date')
    if (knownError) throw knownError
    const since = known!.reduce((max: string, t: { date: string }) => (t.date > max ? t.date : max), '')

    const result = await scrape(edition, {
      postId: state.edition === edition ? state.post_id : undefined,
      pageModified: state.page_modified ?? undefined,
      since: full ? undefined : since || undefined,
      known: known!,
    })
    if (!result) return new Response('Unchanged')
    if (result.full && !result.tips.length) return new Response('No comments found, table left as it is', { status: 502 })

    if (result.tips.length) {
      const { error } = await db.from('forum_tips').upsert(result.tips)
      if (error) throw error
    }
    if (result.full) {
      // Comments removed on the forum (and last edition's) go too
      const { error } = await db.from('forum_tips').delete().not('id', 'in', `(${result.tips.map(t => t.id)})`)
      if (error) throw error
    }
    const { error } = await db.from('forum_tips_state').update({
      edition, post_id: result.postId, page_modified: result.pageModified,
      ...(result.full ? { full_at: now.toISOString() } : {}),
    }).eq('id', 1)
    if (error) throw error
    return new Response(`${result.full ? 'full' : 'new'}: ${result.tips.length} comments`)
  } catch (err) {
    console.error(err)
    return new Response(String((err as Error).message ?? err), { status: 500 })
  } finally {
    // Tells waiting apps (forum_tips_since's "refreshing") that this run is over, also when it failed
    await db.from('forum_tips_state').update({ scraped_at: new Date().toISOString() }).eq('id', 1)
  }
})
