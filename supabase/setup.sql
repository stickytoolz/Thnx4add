-- thnx4add database setup. Paste this whole file into Supabase → SQL Editor → Run.
-- Safe to run more than once.
--
-- Everything people make (pages, comments, adds, mail, posts, pics…) is a row in one
-- table, "docs". Row Level Security decides who can see and change each row:
--   • anyone can read public things (pages, comments, blasts, blogs…)
--   • mail, chat, blocks and invites are only visible to the two people involved
--   • you can only create and change your own things
--   • a few shared actions (joining a group, giving props, RSVPs, page views…) go
--     through the act() function so nobody can edit someone else's stuff directly.

create table if not exists public.docs (
  id text primary key,
  kind text not null,
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  target uuid,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists docs_kind_idx on public.docs (kind);
create index if not exists docs_owner_idx on public.docs (owner);
create index if not exists docs_target_idx on public.docs (target);
create unique index if not exists docs_handle_idx on public.docs (lower(data->>'handle')) where kind = 'user';

alter table public.docs enable row level security;

-- The founder is whoever made the very first page (Pat).
create or replace function public.founder_id() returns uuid
language sql stable security definer set search_path = public as $$
  select owner from public.docs where kind = 'user' and id = owner::text order by created_at asc limit 1
$$;

create or replace function public.try_uuid(t text) returns uuid
language plpgsql immutable as $$
begin
  return t::uuid;
exception when others then
  return null;
end $$;

-- Checks every new or changed row: right author, right "other person", sizes, handles.
create or replace function public.docs_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  author text := coalesce(new.data->>'from', new.data->>'by');
  f uuid := public.founder_id();
  h text;
begin
  if tg_op = 'UPDATE' then
    new.owner := old.owner; new.kind := old.kind; new.id := old.id; new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  if length(new.data::text) > 200000 then raise exception 'too big'; end if;
  if new.kind not in ('user','comment','request','friendship','blast','post','photo','group','event','mail','video','invite','topic','classified','rating','block','chatmsg','score') then
    raise exception 'unknown kind %', new.kind;
  end if;

  -- people can only post as themselves (the founder also runs Addie, the mascot)
  if author is not null and author <> new.owner::text and not (author = 'u_addie' and new.owner = f) then
    raise exception 'you can only post as yourself';
  end if;

  if new.kind = 'user' then
    if new.id <> new.owner::text and not (new.id = 'u_addie' and (f is null or new.owner = f)) then
      raise exception 'not your page';
    end if;
    h := lower(coalesce(new.data->>'handle', ''));
    if h !~ '^[a-z0-9._]{3,24}$' then raise exception 'bad page address'; end if;
    if h in ('addie','admin','administrator','thnx4add','support','help','root','mod','moderator','staff','official','about','settings','api','www','mail','home') and new.id <> 'u_addie' then
      raise exception 'that page address is reserved';
    end if;
    if h = 'pat' and f is not null and f <> new.owner then raise exception 'that page address is reserved'; end if;
  end if;

  -- who the "other person" is comes from the row itself, so it can't be faked
  new.target := case new.kind
    when 'comment' then public.try_uuid(new.data->>'on')
    when 'request' then public.try_uuid(new.data->>'to')
    when 'mail' then public.try_uuid(new.data->>'to')
    when 'chatmsg' then public.try_uuid(new.data->>'to')
    when 'rating' then public.try_uuid(new.data->>'on')
    when 'block' then public.try_uuid(new.data->>'who')
    when 'friendship' then public.try_uuid(case when new.data->>'a' = new.owner::text then new.data->>'b' else new.data->>'a' end)
    else null end;

  if new.kind = 'friendship' and tg_op = 'INSERT' then
    if new.owner::text not in (new.data->>'a', new.data->>'b') then raise exception 'not your friendship'; end if;
    if not (
      new.data->>'a' = 'u_addie' or new.data->>'b' = 'u_addie'
      or new.target = f
      or new.owner = f
      or exists (select 1 from public.docs r where r.kind = 'request' and r.owner = new.target and r.target = new.owner)
    ) then
      raise exception 'they have to add you first';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists docs_check_trg on public.docs;
create trigger docs_check_trg before insert or update on public.docs for each row execute function public.docs_check();

-- Who can see what
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select using (
  kind not in ('mail','chatmsg','block','invite')
  or owner = auth.uid() or target = auth.uid()
);
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert with check (auth.uid() is not null and owner = auth.uid());
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update using (
  owner = auth.uid() or (target = auth.uid() and kind in ('comment','mail'))
);
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete using (
  owner = auth.uid() or (target = auth.uid() and kind in ('comment','request','friendship','mail','chatmsg'))
);

grant select on public.docs to anon, authenticated;
grant insert, update, delete on public.docs to authenticated;

-- New page: everyone gets Pat (the founder) and Addie as friends, plus a welcome note.
create or replace function public.on_new_page() returns trigger
language plpgsql security definer set search_path = public as $$
declare f uuid := public.founder_id();
begin
  if new.kind <> 'user' or new.id <> new.owner::text then return new; end if;
  if f is not null and f <> new.owner then
    insert into public.docs (id, kind, owner, data) values
      ('fr:' || f::text || ':' || new.owner::text, 'friendship', f, jsonb_build_object('a', f::text, 'b', new.owner::text, 'ts', (extract(epoch from now()) * 1000)::bigint))
      on conflict (id) do nothing;
    insert into public.docs (id, kind, owner, data) values
      ('cm:welcome:' || new.owner::text, 'comment', f, jsonb_build_object('on', new.owner::text, 'from', f::text, 'ts', (extract(epoch from now()) * 1000)::bigint,
        'text', 'Hey!! Thnx 4 joining thnx4add. Message me if you need anything!', 'sticker', '', 'graphic', 'g_thnx', 'approved', true))
      on conflict (id) do nothing;
  end if;
  if exists (select 1 from public.docs where id = 'u_addie') then
    insert into public.docs (id, kind, owner, data) values
      ('fr:u_addie:' || new.owner::text, 'friendship', new.owner, jsonb_build_object('a', 'u_addie', 'b', new.owner::text, 'ts', (extract(epoch from now()) * 1000)::bigint))
      on conflict (id) do nothing;
    insert into public.docs (id, kind, owner, data) values
      ('ml:welcome:' || new.owner::text, 'mail', coalesce(f, new.owner), jsonb_build_object('from', 'u_addie', 'to', new.owner::text, 'ts', (extract(epoch from now()) * 1000)::bigint,
        'subject', 'Welcome to thnx4add!', 'read', false,
        'body', E'Hey! I''m Addie.\n\nThings to try first:\n• Change your Layout (it''s the best part)\n• Pick your Top 7\n• Leave a comment on someone''s page\n• Post a Blast to all your friends\n\nThnx 4 the add!'))
      on conflict (id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists on_new_page_trg on public.docs;
create trigger on_new_page_trg after insert on public.docs for each row execute function public.on_new_page();

-- Shared actions on other people's things (only these exact changes are allowed).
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
    update public.docs set data = jsonb_set(data, '{views}', to_jsonb(coalesce((data->>'views')::int, 0) + 1)) where id = p_id;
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

-- Delete my page and everything I made.
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'sign in first'; end if;
  delete from public.docs where owner = me or target = me;
  delete from auth.users where id = me;
end $$;
grant execute on function public.delete_me() to authenticated;

-- Live updates (new comments, adds, mail, chat show up without refreshing)
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; when undefined_object then null;
end $$;

-- Picture storage: anyone can look, you can only add or delete pics in your own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pics', 'pics', true, 3145728, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists pics_read on storage.objects;
create policy pics_read on storage.objects for select using (bucket_id = 'pics');
drop policy if exists pics_insert on storage.objects;
create policy pics_insert on storage.objects for insert to authenticated with check (bucket_id = 'pics' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists pics_delete on storage.objects;
create policy pics_delete on storage.objects for delete to authenticated using (bucket_id = 'pics' and (storage.foldername(name))[1] = auth.uid()::text);
