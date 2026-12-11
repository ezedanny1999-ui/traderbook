-- Let the server-only service role (used by the Telegram bot endpoints) read and write the app tables.
-- Needed on projects where tables created in the SQL Editor are not auto-granted.
grant usage on schema public to service_role;
grant all on public.profiles, public.entries, public.item_costs to service_role;
notify pgrst, 'reload schema';
