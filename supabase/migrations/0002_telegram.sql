-- Telegram bot linking. Run once in Supabase: SQL Editor → New query → paste → Run.

alter table public.profiles
  add column if not exists telegram_chat_id text unique,
  add column if not exists link_code text unique,
  add column if not exists link_code_expires_at timestamptz;

-- Allow entries that arrive through the Telegram bot.
alter table public.entries drop constraint if exists entries_source_check;
alter table public.entries
  add constraint entries_source_check
  check (source in ('voice', 'text', 'manual', 'telegram'));

notify pgrst, 'reload schema';
