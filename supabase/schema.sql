-- Zarvex Core: one private row per user. Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
create table if not exists public.zarvex_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb       not null check (pg_column_size(data) < 2000000),
  device     text,
  updated_at timestamptz not null default now()
);

alter table public.zarvex_state enable row level security;

drop policy if exists "own row select" on public.zarvex_state;
drop policy if exists "own row insert" on public.zarvex_state;
drop policy if exists "own row update" on public.zarvex_state;
drop policy if exists "own row delete" on public.zarvex_state;

create policy "own row select" on public.zarvex_state for select to authenticated using (auth.uid() = user_id);
create policy "own row insert" on public.zarvex_state for insert to authenticated with check (auth.uid() = user_id);
create policy "own row update" on public.zarvex_state for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own row delete" on public.zarvex_state for delete to authenticated using (auth.uid() = user_id);

-- the public (anon) key can never read or write this table; only a logged-in user can touch their own row
revoke all on public.zarvex_state from anon;
grant select, insert, update, delete on public.zarvex_state to authenticated;
