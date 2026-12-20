-- The app asks for tips changed since its last request instead of ids above the newest it has, so comments the
-- forum approves late (moderation keeps their old id and date) and edited comments reach it too.
alter table public.forum_tips add column changed_at timestamptz not null default now();
create index forum_tips_changed_at on public.forum_tips (changed_at);

-- The scraper upserts every comment it reads; only a real change moves changed_at
create function public.forum_tips_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.changed_at := case
    when (new.parent, new.author, new.date, new.html, new.puzzle) is not distinct from
         (old.parent, old.author, old.date, old.html, old.puzzle) then old.changed_at
    else now() end;
  return new;
end $$;
create trigger forum_tips_touch before update on public.forum_tips
  for each row execute function public.forum_tips_touch();

drop function public.forum_tips_since(bigint);

-- Tips changed after `since` (all when null), and `now` to pass as `since` next time.
-- refreshing: a scrape is running, ask again soon.
create function public.forum_tips_since(since timestamptz default null) returns json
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
    'now', now(),
    'tips', coalesce((
      select json_agg(t order by t.id)
      from (
        select id, parent, author, date, html, puzzle from public.forum_tips
        -- a minute of overlap: a scrape that was still writing during the last request is not missed
        where since is null or changed_at > since - interval '1 minute'
      ) t
    ), '[]')
  );
end $$;
revoke execute on function public.forum_tips_since(timestamptz) from public;
grant execute on function public.forum_tips_since(timestamptz) to anon, authenticated;
