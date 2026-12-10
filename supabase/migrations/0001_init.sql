-- TraderBook schema. Run once in Supabase: SQL Editor → New query → paste → Run.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  business_name text,
  preferred_language text not null default 'en'
    check (preferred_language in ('en', 'pcm', 'ig', 'yo', 'ha')),
  created_at timestamptz not null default now()
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('sale', 'expense')),
  amount_kobo bigint not null check (amount_kobo > 0),
  item text,
  quantity numeric,
  unit text,
  category text,
  note text,
  occurred_at timestamptz not null default now(),
  source text check (source in ('voice', 'text', 'manual')),
  raw_input text,
  created_at timestamptz not null default now()
);

create index if not exists entries_user_occurred_idx
  on public.entries (user_id, occurred_at desc);

-- Row Level Security: every user sees and edits only their own rows.
alter table public.profiles enable row level security;
alter table public.entries enable row level security;

drop policy if exists "own profile select" on public.profiles;
drop policy if exists "own profile insert" on public.profiles;
drop policy if exists "own profile update" on public.profiles;
create policy "own profile select" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "own profile insert" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy "own profile update" on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "own entries select" on public.entries;
drop policy if exists "own entries insert" on public.entries;
drop policy if exists "own entries update" on public.entries;
drop policy if exists "own entries delete" on public.entries;
create policy "own entries select" on public.entries
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own entries insert" on public.entries
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own entries update" on public.entries
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "own entries delete" on public.entries
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Make sure the app's logged-in role can use the tables.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
notify pgrst, 'reload schema';
