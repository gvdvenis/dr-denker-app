-- Forum tips from roderik.net, written by the scrape-forum-tips Edge Function and readable by everyone.
create table public.forum_tips (
  id bigint primary key,           -- WordPress comment id; grows with each new comment, so the app fetches id > last seen
  parent bigint not null default 0,
  author text not null default '',
  date text not null,              -- as WordPress gives it (site time, no zone)
  html text not null,
  puzzle int                       -- null when the comment has no Rebusnummer
);

alter table public.forum_tips enable row level security;
create policy "Forum tips are public" on public.forum_tips for select to anon, authenticated using (true);
grant select on public.forum_tips to anon, authenticated;

-- Every 5 minutes in December and January. The secret is in Vault (name forum_tips_cron_secret) and in the
-- function's CRON_SECRET; neither is in the repo.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('scrape-forum-tips', '*/5 * * 12,1 *', $$
  select net.http_post(
    url := 'https://sudeextbhjlvoppikjzc.supabase.co/functions/v1/scrape-forum-tips',
    headers := jsonb_build_object(
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'forum_tips_cron_secret')
    )
  )
$$);
