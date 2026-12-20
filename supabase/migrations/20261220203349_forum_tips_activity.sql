-- Scrape roderik.net only while someone uses the tips: the app asks through forum_tips_since(), which marks
-- "last seen"; the 5-minute schedule only scrapes within 60 minutes of that. The first request after a quiet
-- hour starts a scrape right away and tells the app to ask again shortly.

-- One row: what the scraper and the activity check remember between runs. No policies: only the service role
-- and the functions below (security definer) use it.
create table public.forum_tips_state (
  id int primary key default 1 check (id = 1),
  last_seen_at timestamptz,        -- last tips request from an app
  scrape_started_at timestamptz,
  scraped_at timestamptz,          -- last run finished (also when it failed)
  edition int,
  post_id bigint,
  page_modified text,              -- the post page's Last-Modified, for If-Modified-Since
  full_at timestamptz              -- last full fetch (edited and removed comments)
);
insert into public.forum_tips_state (id) values (1);
alter table public.forum_tips_state enable row level security;

create function public.start_forum_scrape() returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.forum_tips_state set scrape_started_at = now() where id = 1;
  perform net.http_post(
    url := 'https://sudeextbhjlvoppikjzc.supabase.co/functions/v1/scrape-forum-tips',
    headers := jsonb_build_object(
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'forum_tips_cron_secret')
    )
  );
end $$;
revoke execute on function public.start_forum_scrape() from public, anon, authenticated;

-- The app's only way to read tips: those with id > last_id. refreshing: a scrape is running, ask again soon.
create function public.forum_tips_since(last_id bigint default 0) returns json
language plpgsql security definer set search_path = '' as $$
declare
  s public.forum_tips_state;
begin
  select * into s from public.forum_tips_state where id = 1 for update;
  if s.last_seen_at is null or s.last_seen_at < now() - interval '60 minutes' then
    perform public.start_forum_scrape();
    s.scrape_started_at := now();
  end if;
  update public.forum_tips_state set last_seen_at = now() where id = 1;
  return json_build_object(
    'refreshing', s.scrape_started_at > now() - interval '30 seconds'
                  and s.scrape_started_at > coalesce(s.scraped_at, '-infinity'),
    'tips', coalesce((
      select json_agg(t order by t.id)
      from (select id, parent, author, date, html, puzzle from public.forum_tips where id > last_id) t
    ), '[]')
  );
end $$;
revoke execute on function public.forum_tips_since(bigint) from public;
grant execute on function public.forum_tips_since(bigint) to anon, authenticated;

-- Reading the table directly is no longer needed
drop policy "Forum tips are public" on public.forum_tips;
revoke select on public.forum_tips from anon, authenticated;

-- Same name, so this replaces the every-5-minutes job: it now skips when nobody was seen in the last hour
select cron.schedule('scrape-forum-tips', '*/5 * * 12,1 *', $$
  select public.start_forum_scrape()
  from public.forum_tips_state
  where id = 1 and last_seen_at > now() - interval '60 minutes'
$$);
