-- thnx4add: look up an Apple Music song (name, artist, 30-second preview, cover) so the
-- site's own retro player can play it. Paste into Supabase → SQL Editor → Run. Safe to re-run.

create extension if not exists http with schema extensions;

create table if not exists public.apple_songs (
  id text primary key,
  info jsonb,
  fetched_at timestamptz not null default now()
);
alter table public.apple_songs enable row level security; -- nobody reads this table directly

create or replace function public.apple_song(p_id text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  cached public.apple_songs;
  res extensions.http_response;
  t jsonb;
  out jsonb;
begin
  if p_id !~ '^[0-9]{1,15}$' then raise exception 'bad song id'; end if;
  select * into cached from public.apple_songs where id = p_id;
  if found and cached.fetched_at > now() - interval '7 days' then return cached.info; end if;

  select * into res from extensions.http_get('https://itunes.apple.com/lookup?id=' || p_id || '&entity=song&country=us');
  if res.status <> 200 then return cached.info; end if;
  select x into t from jsonb_array_elements((res.content::jsonb)->'results') x where x->>'wrapperType' = 'track' limit 1;
  if t is null then return null; end if;

  out := jsonb_build_object(
    'name', t->>'trackName',
    'artist', t->>'artistName',
    'preview', t->>'previewUrl',
    'art', replace(coalesce(t->>'artworkUrl100', ''), '100x100', '300x300'),
    'link', t->>'trackViewUrl'
  );
  insert into public.apple_songs (id, info, fetched_at) values (p_id, out, now())
    on conflict (id) do update set info = excluded.info, fetched_at = now();
  return out;
end $$;

grant execute on function public.apple_song(text) to anon, authenticated;
