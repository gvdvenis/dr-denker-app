-- Sign-in by approval link. The app that asks for the code registers a request id and a secret; the button in the
-- e-mail opens approve.html, which hands the e-mail's token hash to that request; the waiting app collects it with
-- its secret and signs itself in. Only these functions reach the table (RLS on, no policies).
create table public.pending_logins (
  id          uuid primary key,
  secret_hash bytea not null,
  token_hash  text,
  expires_at  timestamptz not null default now() + interval '1 hour'
);

alter table public.pending_logins enable row level security;

create function public.login_link_start(request uuid, secret text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(secret) < 32 then raise exception 'secret too short'; end if;
  delete from public.pending_logins where expires_at < now();
  if (select count(*) from public.pending_logins) >= 1000 then raise exception 'too many pending sign-ins'; end if;
  insert into public.pending_logins (id, secret_hash) values (request, extensions.digest(secret, 'sha256'))
  on conflict (id) do update set secret_hash = excluded.secret_hash, token_hash = null, expires_at = now() + interval '1 hour'
  where pending_logins.secret_hash = excluded.secret_hash;
end $$;

-- From the e-mail's button; the newest click wins (after a resend, only the newest mail's token works)
create function public.login_link_approve(request uuid, token text) returns boolean
language sql security definer set search_path = '' as $$
  update public.pending_logins set token_hash = token
  where id = request and expires_at > now() and length(token) between 20 and 200
  returning true;
$$;

-- The waiting app asks every few seconds; the token is handed out once
create function public.login_link_poll(request uuid, secret text) returns text
language sql security definer set search_path = '' as $$
  delete from public.pending_logins
  where id = request and secret_hash = extensions.digest(secret, 'sha256') and token_hash is not null and expires_at > now()
  returning token_hash;
$$;

revoke all on function public.login_link_start(uuid, text), public.login_link_approve(uuid, text), public.login_link_poll(uuid, text) from public;
grant execute on function public.login_link_start(uuid, text), public.login_link_approve(uuid, text), public.login_link_poll(uuid, text) to anon, authenticated;
