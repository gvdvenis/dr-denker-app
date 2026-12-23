-- Anonymous usage counters for the stats board (npm run stats); README.md, Privacy, describes what is kept.
-- One row per day, metric and key holding a count: no row per visit and nothing that identifies a device. The app
-- counts each action at most once per device per day (it remembers what it counted), so counts are devices.
create table public.usage_counters (
  day    date not null,             -- Europe/Amsterdam; week: its Monday, month: its first day
  metric text not null,             -- devices, new, week, month, hour, lang, mode, puzzle, answer, feature
  key    text not null default '',  -- devices: country (from Cloudflare's cf-ipcountry); hour: 00-23; puzzle: 1-40 ...
  n      int  not null default 0,
  primary key (day, metric, key)
);
alter table public.usage_counters enable row level security;   -- no policies: only count_usage writes

-- counters: [[metric, key], ...]. Unknown metrics and odd keys are skipped, so nobody can fill the table with junk.
create function public.count_usage(counters jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c jsonb; m text; k text;
  today date := (now() at time zone 'Europe/Amsterdam')::date;
begin
  if jsonb_typeof(counters) <> 'array' or jsonb_array_length(counters) > 12 then return; end if;
  for c in select * from jsonb_array_elements(counters) loop
    m := c->>0; k := coalesce(c->>1, '');
    if m = 'devices' then
      k := coalesce(substr(current_setting('request.headers', true)::json->>'cf-ipcountry', 1, 2), '??');
    elsif not (m in ('new', 'week', 'month') and k = ''
            or m = 'hour' and k ~ '^([01][0-9]|2[0-3])$'
            or m = 'lang' and k ~ '^[a-z]{2}$'
            or m = 'mode' and k in ('app', 'browser')
            or m in ('puzzle', 'answer') and k ~ '^([1-9]|[1-3][0-9]|40)$'
            or m = 'feature' and k in ('tips', 'puzzletips', 'crossword', 'story', 'install', 'signin', 'whatsnew')) then
      continue;
    end if;
    insert into public.usage_counters (day, metric, key, n)
    values (case m when 'week' then date_trunc('week', today)::date when 'month' then date_trunc('month', today)::date else today end, m, k, 1)
    on conflict (day, metric, key) do update set n = usage_counters.n + 1;
  end loop;
end $$;
revoke execute on function public.count_usage(jsonb) from public;
grant execute on function public.count_usage(jsonb) to anon, authenticated;

-- Kept 13 months, so last year's edition can be compared
select cron.schedule('usage-counters-retention', '30 4 * * *', $$
  delete from public.usage_counters where day < (now() - interval '13 months')::date
$$);
