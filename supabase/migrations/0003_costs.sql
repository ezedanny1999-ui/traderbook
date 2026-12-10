-- Cost prices and real profit. Run once in Supabase: SQL Editor → New query → paste → Run.

-- History of what one unit of each item costs the trader. The latest row per item is the current price.
create table if not exists public.item_costs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item text not null,                 -- lowercase, e.g. 'chicken'
  unit text,                          -- e.g. 'carton'
  unit_cost_kobo bigint not null check (unit_cost_kobo > 0),
  source text not null default 'manual' check (source in ('purchase', 'manual', 'telegram')),
  created_at timestamptz not null default now()
);

create index if not exists item_costs_user_item_idx
  on public.item_costs (user_id, item, created_at desc);

alter table public.item_costs enable row level security;

drop policy if exists "own costs select" on public.item_costs;
drop policy if exists "own costs insert" on public.item_costs;
drop policy if exists "own costs delete" on public.item_costs;
create policy "own costs select" on public.item_costs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own costs insert" on public.item_costs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own costs delete" on public.item_costs
  for delete to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on public.item_costs to authenticated;

-- What the goods in a sale cost, frozen at the moment of the sale.
alter table public.entries add column if not exists cost_kobo bigint;

-- Last day the trader confirmed their cost prices (morning price check).
alter table public.profiles add column if not exists prices_checked_on date;

notify pgrst, 'reload schema';
