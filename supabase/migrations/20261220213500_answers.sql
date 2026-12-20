-- Answers per player, for syncing across devices. Newest per puzzle wins (merged in the app).
create table public.answers (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  edition    text not null,                                  -- puzzle year, e.g. '2026'
  puzzle     smallint not null check (puzzle between 1 and 40),
  answer     text not null default '',                      -- '' = cleared, so a merge doesn't bring the old answer back
  updated_at timestamptz not null,
  primary key (user_id, edition, puzzle)
);

alter table public.answers enable row level security;

create policy "own answers only" on public.answers
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Live updates to a player's other open devices
alter publication supabase_realtime add table public.answers;
