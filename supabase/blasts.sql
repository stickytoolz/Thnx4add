-- thnx4add: Blasts can be "friends" (only the poster's friends can see them) or "everyone".
-- Older Blasts with no choice count as friends-only. Paste into Supabase → SQL Editor → Run.
-- Safe to re-run.

create or replace function public.are_friends(x text, y text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.docs
    where kind = 'friendship'
      and ((data->>'a' = x and data->>'b' = y) or (data->>'a' = y and data->>'b' = x))
  )
$$;

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select using (
  owner = auth.uid()
  or target = auth.uid()
  or (kind not in ('mail', 'chatmsg', 'block', 'invite', 'blast'))
  or (kind = 'blast' and coalesce(data->>'audience', 'friends') = 'everyone')
  or (kind = 'blast' and auth.uid() is not null and public.are_friends(coalesce(data->>'from', owner::text), auth.uid()::text))
);

create index if not exists docs_friend_a_idx on public.docs ((data->>'a')) where kind = 'friendship';
create index if not exists docs_friend_b_idx on public.docs ((data->>'b')) where kind = 'friendship';
