# Telegram bot via n8n

TraderBook exposes a small "bot API" that an n8n workflow calls. n8n handles Telegram; TraderBook does the AI and the bookkeeping.

All requests need the header `Authorization: Bearer <BOT_SECRET>`.
Base URL: `https://traderbook-swart.vercel.app`

## Setup (once)
1. Run `supabase/migrations/0002_telegram.sql` in the Supabase SQL Editor.
2. In Vercel → Settings → Environment Variables add:
   - `BOT_SECRET`: any long random string (also used in n8n).
   - `SUPABASE_SERVICE_ROLE_KEY`: Supabase → Project Settings → API Keys → **secret** key. Server-only, never share.
   - `NEXT_PUBLIC_TELEGRAM_BOT_USERNAME`: the bot's username without `@`.
   Then redeploy.
3. Create the bot with @BotFather on Telegram and put its token in an n8n Telegram credential.

## Workflow 1: chat (Telegram Trigger → HTTP Request → Telegram send)
- **Telegram Trigger** on `message`.
- If the message has `voice`: **Telegram → Get File** (download), then
  `POST /api/bot/message` as **multipart/form-data** with fields `chat_id` = `{{$json.message.chat.id}}` and `audio` = the binary file.
- Else: `POST /api/bot/message` with JSON `{ "chat_id": "<chat id>", "text": "<message text>" }`.
- **Telegram → Send Message** to the same chat with text `{{$json.reply}}`.

The endpoint handles everything: linking (`/start CODE` or the bare 6-letter code), saving sales/expenses, answering questions, `/summary`, `/undo`, `/help`. It always returns `{ "reply": "..." }`.

## Workflow 2: evening recap (Schedule → loop)
- **Schedule Trigger** daily at 20:00 Africa/Lagos.
- `GET /api/bot/users` → `{ "chats": [{ "chat_id": "..." }] }`.
- For each chat: `POST /api/bot/summary` with `{ "chat_id": "..." }` → **Telegram Send Message** with `{{$json.reply}}`.

## Linking a trader
In the app: Insights → **Connect Telegram** → shows a 6-letter code and an "Open Telegram" button (deep link `t.me/<bot>?start=<code>`), which sends `/start CODE` to the bot.

## Workflow 3: morning price check (Schedule → loop)
Cost prices change often, so each morning the bot asks whether they changed.
- **Schedule Trigger** daily at 07:30 Africa/Lagos.
- `GET /api/bot/users` → for each chat: `POST /api/bot/prices-check` with `{ "chat_id": "..." }`.
- If `skip` is `false`, **Telegram Send Message** with `{{$json.reply}}`. If `skip` is `true` (no prices yet, or the trader already confirmed today in the web app), send nothing.

Replies need no special handling: they arrive in Workflow 1 like any message.
`/api/bot/message` understands "same" (keeps prices, marks today as checked) and price updates by text or voice,
e.g. "chicken don go 7,500 per carton". Web app and Telegram share the same "checked today" flag, so the trader is never asked twice.

## Built workflow (n8n Cloud): "TraderBook Agent"
One canvas, four triggers, each with a plain-language sticky note:
1. **Talking with traders**: Telegram message → "typing…" → voice note or text → `/api/bot/message` → reply.
2. **Evening summary**: daily 20:00 Africa/Lagos → `/api/bot/users` → `/api/bot/summary` per chat → send.
3. **Morning price check**: daily 07:30 Africa/Lagos → `/api/bot/users` → `/api/bot/prices-check` per chat → send if `skip` is false.
4. **Monthly summary**: 1st of every month 08:05 Africa/Lagos → `/api/bot/users` → `/api/bot/summary` with `{"period":"last-month"}` per chat → send if `reply` is not empty.

Traders can also send `/month` any time for this month so far.

Credentials: Telegram API (BotFather token, bot @TraderBookNGBot) and Header Auth (`Authorization: Bearer <BOT_SECRET>`).
Supabase note: the service role needs table grants (`supabase/migrations/0004_service_role_grants.sql`).
