-- thnx4add phone notifications (Web Push). Safe to run more than once.
-- Each phone that turns on notifications saves its push address here (only its owner can see it).
-- When someone gets a comment, an add request, mail or a chat message, the database calls
-- the "push" Edge Function, which sends the notification.
create extension if not exists pg_net;

create table if not exists public.push_subs (
  endpoint text primary key,
  owner uuid not null references auth.users (id) on delete cascade,
  sub jsonb not null,
  kinds jsonb not null default '{"comment":true,"request":true,"mail":true,"chatmsg":true}'::jsonb,
  updated_at timestamptz not null default now()
);
create index if not exists push_subs_owner_idx on public.push_subs (owner);
alter table public.push_subs enable row level security;
drop policy if exists push_subs_read on public.push_subs;
create policy push_subs_read on public.push_subs for select using (owner = auth.uid());
revoke all on public.push_subs from anon, authenticated;
grant select on public.push_subs to authenticated;
grant select, delete on public.push_subs to service_role;

-- private settings for the database → function call (nobody but the database can read it)
create table if not exists public.push_config (k text primary key, v text not null);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;

-- Save (or move to me) this phone's push address and which kinds I want.
create or replace function public.push_save(p_sub jsonb, p_kinds jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ep text := p_sub->>'endpoint'; host text; k jsonb;
begin
  if me is null then raise exception 'sign in first'; end if;
  if ep is null or length(ep) > 1000 or ep !~ '^https://' or length(p_sub::text) > 2000 then raise exception 'bad endpoint'; end if;
  host := split_part(split_part(ep, '://', 2), '/', 1);
  if not (host = 'web.push.apple.com' or host = 'fcm.googleapis.com' or host = 'updates.push.services.mozilla.com'
          or host like '%.push.services.mozilla.com' or host like '%.notify.windows.com') then
    raise exception 'unknown push service';
  end if;
  k := jsonb_build_object(
    'comment', coalesce((p_kinds->>'comment')::boolean, true),
    'request', coalesce((p_kinds->>'request')::boolean, true),
    'mail', coalesce((p_kinds->>'mail')::boolean, true),
    'chatmsg', coalesce((p_kinds->>'chatmsg')::boolean, true));
  insert into push_subs (endpoint, owner, sub, kinds, updated_at) values (ep, me, p_sub, k, now())
    on conflict (endpoint) do update set owner = me, sub = excluded.sub, kinds = excluded.kinds, updated_at = now();
end $$;

-- Stop notifications on this phone.
create or replace function public.push_forget(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint and owner = auth.uid();
$$;

revoke all on function public.push_save(jsonb, jsonb), public.push_forget(text) from public, anon;
grant execute on function public.push_save(jsonb, jsonb), public.push_forget(text) to authenticated;

-- After a comment / add request / mail / chat message is saved, ask the function to notify.
create or replace function public.push_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare u text; s text;
begin
  if new.kind not in ('comment','request','mail','chatmsg') or new.target is null or new.target = new.owner then return new; end if;
  if new.id like 'cm:welcome:%' or new.id like 'ml:welcome:%' then return new; end if;
  if not exists (select 1 from push_subs where owner = new.target) then return new; end if;
  select v into u from push_config where k = 'url';
  select v into s from push_config where k = 'secret';
  if u is null or s is null then return new; end if;
  perform net.http_post(url := u, body := jsonb_build_object('id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s), timeout_milliseconds := 15000);
  return new;
exception when others then
  return new; -- never let notifications break posting
end $$;
drop trigger if exists push_notify_trg on public.docs;
create trigger push_notify_trg after insert on public.docs for each row execute function public.push_notify();

-- "Send me a test" button in Settings (only ever buzzes your own phones).
create or replace function public.push_test() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); u text; s text;
begin
  if me is null then raise exception 'sign in first'; end if;
  select v into u from push_config where k = 'url';
  select v into s from push_config where k = 'secret';
  perform net.http_post(url := u, body := jsonb_build_object('test', me::text),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s), timeout_milliseconds := 15000);
end $$;
revoke all on function public.push_test() from public, anon;
grant execute on function public.push_test() to authenticated;
