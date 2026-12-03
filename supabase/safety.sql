-- thnx4add safety tools. Paste into Supabase → SQL Editor → Run. Safe to re-run.
--   • The founder (Pat) can remove any post, and ban a page (deletes it, its stuff, and its login,
--     and stops that email from signing up again).
--   • People can choose to only get mail / chat from friends.
--   • "Who viewed me": signed-in visitors who turned on "show me" in Settings, last 30 days.

create or replace function public.is_founder() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and auth.uid() = public.founder_id()
$$;
grant execute on function public.is_founder() to authenticated;

-- remove one thing (comment, Blast, blog post, pic, video, topic, ad, group, event…)
create or replace function public.mod_remove(p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_founder() then raise exception 'only the founder can do that'; end if;
  if exists (select 1 from public.docs where id = p_id and kind = 'user') then raise exception 'use ban for pages'; end if;
  delete from public.docs where id = p_id;
end $$;
grant execute on function public.mod_remove(text) to authenticated;

-- remove one reply inside a blog post / pic / forum topic / group board
create or replace function public.mod_remove_reply(p_id text, p_list text, p_index int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_founder() then raise exception 'only the founder can do that'; end if;
  if p_list not in ('comments', 'posts') then raise exception 'bad list'; end if;
  update public.docs set data = jsonb_set(data, array[p_list], (data->p_list) - p_index) where id = p_id and jsonb_typeof(data->p_list) = 'array';
end $$;
grant execute on function public.mod_remove_reply(text, text, int) to authenticated;

create table if not exists public.banned_emails (email text primary key, at timestamptz not null default now());
alter table public.banned_emails enable row level security;

create or replace function public.mod_ban(p_user text) returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := public.try_uuid(p_user);
begin
  if not public.is_founder() then raise exception 'only the founder can do that'; end if;
  if uid is null or uid = auth.uid() then raise exception 'cannot ban that page'; end if;
  insert into public.banned_emails (email) select lower(email) from auth.users where id = uid and email is not null on conflict do nothing;
  delete from public.docs where owner = uid or target = uid or id = uid::text;
  delete from public.page_views where page = uid::text or viewer = uid::text;
  delete from auth.users where id = uid;
end $$;
grant execute on function public.mod_ban(text) to authenticated;

create or replace function public.block_banned_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.banned_emails where email = lower(new.email)) then
    raise exception 'This email can''t make a page on thnx4add.';
  end if;
  return new;
end $$;
drop trigger if exists block_banned_signup_trg on auth.users;
create trigger block_banned_signup_trg before insert on auth.users for each row execute function public.block_banned_signup();

-- friends-only messages: if someone turned it on, only friends (and the founder) can mail / chat them
create or replace function public.dm_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind not in ('mail', 'chatmsg') or new.target is null or new.target = new.owner then return new; end if;
  if new.owner = public.founder_id() then return new; end if;
  if exists (select 1 from public.docs where id = new.target::text and kind = 'user' and data->>'dmFriendsOnly' = 'true')
     and not public.are_friends(new.owner::text, new.target::text) then
    raise exception 'only takes messages from friends';
  end if;
  return new;
end $$;
drop trigger if exists dm_check_trg on public.docs;
create trigger dm_check_trg before insert on public.docs for each row execute function public.dm_check();

-- who viewed me (only people who chose to be shown)
create or replace function public.my_recent_viewers() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', v.viewer, 'at', (extract(epoch from v.at) * 1000)::bigint) order by v.at desc), '[]'::jsonb)
  from (
    select pv.viewer, max(pv.at) as at
    from public.page_views pv
    join public.docs u on u.id = pv.viewer and u.kind = 'user' and u.data->>'showInViews' = 'true'
    where pv.page = auth.uid()::text and pv.at > now() - interval '30 days'
    group by pv.viewer
    order by max(pv.at) desc
    limit 50
  ) v
$$;
grant execute on function public.my_recent_viewers() to authenticated;
