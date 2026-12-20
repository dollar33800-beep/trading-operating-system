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


-- ---------------------------------------------------------------
-- Profiles: name / mobile / email of each registered user (private)
-- ---------------------------------------------------------------
create table if not exists public.zarvex_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text check (char_length(name) <= 80),
  mobile text check (mobile is null or mobile ~ '^[0-9]{10}$'),
  email text,
  referral text check (char_length(referral) <= 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.zarvex_profiles enable row level security;
revoke all on public.zarvex_profiles from anon;
grant select, insert, update, delete on public.zarvex_profiles to authenticated;
create policy "zp_select_own" on public.zarvex_profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "zp_insert_own" on public.zarvex_profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "zp_update_own" on public.zarvex_profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "zp_delete_own" on public.zarvex_profiles for delete to authenticated using ((select auth.uid()) = user_id);


-- Per-user 24/7 AI bot (server-side). Worker: edge function tos-user-bots (cron every minute).
create table if not exists public.tos_user_bots(
 user_id uuid primary key references auth.users on delete cascade,
 enabled boolean not null default false, close_req boolean not null default false,
 capital numeric not null check (capital between 10 and 10000000),
 cfg jsonb not null default '{"style":"balanced","risk":0.01,"syms":"ALL"}',
 state jsonb, journal jsonb, rev int not null default 0,
 started_at timestamptz, last_run bigint, updated_at timestamptz default now());
alter table public.tos_user_bots enable row level security;
-- users may only read their own row; all writes go through security-definer RPCs:
-- tos_bot_start(amount, cfg), tos_bot_stop(), tos_bot_set_capital(amount), tos_bot_set_cfg(cfg)
