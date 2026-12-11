-- Lets the Telegram bot remember a question it just asked (e.g. "How much did you sell the chicken for?"),
-- so the trader can simply reply "47k". Run once in Supabase SQL Editor.
alter table public.profiles add column if not exists bot_pending jsonb;
alter table public.profiles add column if not exists bot_pending_at timestamptz;
notify pgrst, 'reload schema';
