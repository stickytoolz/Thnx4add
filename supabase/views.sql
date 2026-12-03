-- thnx4add: page views kept privately.
--   • Anyone can see a page's views in the last 24 hours (views_24h).
--   • Only the page's owner can see week / month / all-time and live viewers (my_view_stats).
-- The old public all-time number is moved into a private table and removed from pages.
-- Paste into Supabase → SQL Editor → Run. Safe to re-run.

create table if not exists public.page_views (
  id bigserial primary key,
  page text not null,
  viewer text not null,          -- a signed-in person's id, or a random id for signed-out visitors
  at timestamptz not null default now()
);
create index if not exists page_views_page_at_idx on public.page_views (page, at desc);
alter table public.page_views enable row level security; -- nobody reads this table directly

create table if not exists public.page_live (
  page text not null,
  viewer text not null,
  seen timestamptz not null default now(),
  primary key (page, viewer)
);
alter table public.page_live enable row level security;

create table if not exists public.page_view_totals (
  page text primary key,
  legacy int not null default 0  -- views counted before this update
);
alter table public.page_view_totals enable row level security;

-- move the old public counts into the private table, then take them off the pages
insert into public.page_view_totals (page, legacy)
  select id, coalesce((data->>'views')::int, 0) from public.docs where kind = 'user' and data ? 'views'
  on conflict (page) do update set legacy = greatest(public.page_view_totals.legacy, excluded.legacy);
update public.docs set data = data - 'views' where kind = 'user' and data ? 'views';

-- Someone opened a page. Counted at most once per person per page every 30 minutes; your own visits don't count.
create or replace function public.view_page(p_page text, p_session text default '') returns void
language plpgsql security definer set search_path = public as $$
declare
  who text := coalesce(auth.uid()::text, 'anon:' || left(coalesce(nullif(p_session, ''), 'x'), 64));
  owner_id uuid;
begin
  select owner into owner_id from public.docs where id = p_page and kind = 'user';
  if not found then return; end if;
  if auth.uid() is not null and (owner_id = auth.uid() or p_page = auth.uid()::text) then return; end if;
  insert into public.page_live (page, viewer, seen) values (p_page, who, now())
    on conflict (page, viewer) do update set seen = now();
  if exists (select 1 from public.page_views where page = p_page and viewer = who and at > now() - interval '30 minutes') then return; end if;
  insert into public.page_views (page, viewer) values (p_page, who);
end $$;
grant execute on function public.view_page(text, text) to anon, authenticated;

-- "Still here" ping while someone keeps a page open (for the live viewer count).
create or replace function public.view_ping(p_page text, p_session text default '') returns void
language plpgsql security definer set search_path = public as $$
declare who text := coalesce(auth.uid()::text, 'anon:' || left(coalesce(nullif(p_session, ''), 'x'), 64));
begin
  if auth.uid() is not null and p_page = auth.uid()::text then return; end if;
  if not exists (select 1 from public.docs where id = p_page and kind = 'user') then return; end if;
  insert into public.page_live (page, viewer, seen) values (p_page, who, now())
    on conflict (page, viewer) do update set seen = now();
  delete from public.page_live where seen < now() - interval '1 day';
end $$;
grant execute on function public.view_ping(text, text) to anon, authenticated;

-- Public: views in the last 24 hours.
create or replace function public.views_24h(p_page text) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.page_views where page = p_page and at > now() - interval '24 hours'
$$;
grant execute on function public.views_24h(text) to anon, authenticated;

-- Private: your own numbers.
create or replace function public.my_view_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me text := auth.uid()::text;
begin
  if me is null then raise exception 'sign in first'; end if;
  return jsonb_build_object(
    'live', (select count(*) from public.page_live where page = me and seen > now() - interval '90 seconds'),
    'day', (select count(*) from public.page_views where page = me and at > now() - interval '24 hours'),
    'week', (select count(*) from public.page_views where page = me and at > now() - interval '7 days'),
    'month', (select count(*) from public.page_views where page = me and at > now() - interval '30 days'),
    'all', (select count(*) from public.page_views where page = me) + coalesce((select legacy from public.page_view_totals where page = me), 0)
  );
end $$;
grant execute on function public.my_view_stats() to authenticated;

-- Old-style "view" action now goes to the private counter instead of the page.
create or replace function public.act(p_action text, p_id text, p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me text := auth.uid()::text;
  d public.docs;
  nowms bigint := (extract(epoch from now()) * 1000)::bigint;
  txt text := left(coalesce(p_payload->>'text', ''), 1000);
  i int;
begin
  if p_action not in ('view','play','video_view') and me is null then raise exception 'sign in first'; end if;
  select * into d from public.docs where id = p_id for update;
  if not found then raise exception 'not found'; end if;

  if p_action = 'view' and d.kind = 'user' then
    perform public.view_page(p_id, coalesce(p_payload->>'session', ''));
  elsif p_action = 'play' and d.kind = 'user' then
    i := coalesce((p_payload->>'i')::int, 0);
    update public.docs set data = jsonb_set(jsonb_set(data, '{band,playsToday}', to_jsonb(coalesce((data#>>'{band,playsToday}')::int, 0) + 1)),
      array['band','songs',i::text,'plays'], to_jsonb(coalesce((data#>>array['band','songs',i::text,'plays'])::int, 0) + 1))
      where id = p_id and jsonb_typeof(data#>array['band','songs',i::text]) = 'object';
  elsif p_action = 'video_view' and d.kind = 'video' then
    update public.docs set data = jsonb_set(data, '{views}', to_jsonb(coalesce((data->>'views')::int, 0) + 1)) where id = p_id;
  elsif p_action = 'props' and d.kind = 'post' then
    update public.docs set data = jsonb_set(data, '{props}',
      case when coalesce(data->'props', '[]'::jsonb) ? me
        then coalesce((select jsonb_agg(x) from jsonb_array_elements(data->'props') x where x <> to_jsonb(me)), '[]'::jsonb)
        else coalesce(data->'props', '[]'::jsonb) || to_jsonb(me) end) where id = p_id;
  elsif p_action = 'reply' and d.kind in ('post','photo') and txt <> '' then
    update public.docs set data = jsonb_set(data, '{comments}', coalesce(data->'comments', '[]'::jsonb) || jsonb_build_object('from', me, 'ts', nowms, 'text', txt)) where id = p_id;
  elsif p_action = 'reply' and d.kind = 'topic' and txt <> '' then
    update public.docs set data = jsonb_set(data, '{posts}', coalesce(data->'posts', '[]'::jsonb) || jsonb_build_object('from', me, 'ts', nowms, 'text', left(coalesce(p_payload->>'text', ''), 3000))) where id = p_id;
  elsif p_action = 'reply' and d.kind = 'group' and txt <> '' then
    update public.docs set data = jsonb_set(data, '{posts}', coalesce(data->'posts', '[]'::jsonb) || jsonb_build_object('id', 'gp' || nowms, 'from', me, 'ts', nowms, 'text', txt)) where id = p_id;
  elsif p_action = 'join' and d.kind = 'group' then
    update public.docs set data = jsonb_set(data, '{members}',
      case when coalesce(data->'members', '[]'::jsonb) ? me
        then coalesce((select jsonb_agg(x) from jsonb_array_elements(data->'members') x where x <> to_jsonb(me)), '[]'::jsonb)
        else coalesce(data->'members', '[]'::jsonb) || to_jsonb(me) end) where id = p_id;
  elsif p_action = 'rsvp' and d.kind = 'event' then
    update public.docs set data = data
      || jsonb_build_object('going', coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(data->'going','[]'::jsonb)) x where x <> to_jsonb(me)), '[]'::jsonb) || case when p_payload->>'status' = 'going' then jsonb_build_array(me) else '[]'::jsonb end)
      || jsonb_build_object('maybe', coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(data->'maybe','[]'::jsonb)) x where x <> to_jsonb(me)), '[]'::jsonb) || case when p_payload->>'status' = 'maybe' then jsonb_build_array(me) else '[]'::jsonb end)
      where id = p_id;
  elsif p_action = 'invite' and d.kind = 'event' then
    update public.docs set data = jsonb_set(data, '{invited}', coalesce(data->'invited', '[]'::jsonb) || coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(p_payload->'ids','[]'::jsonb)) x where jsonb_typeof(x) = 'string'), '[]'::jsonb)) where id = p_id;
  else
    raise exception 'not allowed';
  end if;
  return (select data from public.docs where id = p_id);
end $$;
grant execute on function public.act(text, text, jsonb) to anon, authenticated;
