# CLAUDE.md — TraderBook (Zura Hack: Beta Edition)

> Working name: **TraderBook** (rename freely). Builder: Daniel Eze (solo).
> Read this whole file before writing code. Keep it updated as decisions change.

## 1. Hackathon constraints (non-negotiable)

- Event: Zura Hack Beta Edition, online. **Hard deadline: Sun 20 Dec 2026, 11:59 pm WAT.** Target submission: **19 Dec**.
- Track: **AI & agents**.
- Judging (25% each): **Impact, Execution (it must work), Design, Pitch.** A working demo beats polish.
- All code is written during the hackathon. Open-source libs, public APIs and AI tools are allowed.
- Deliverables: a **public GitHub repo**, a **≤2-minute demo video on X** (#zurahack, tag @zura_hack), a **write-up crediting all libraries/APIs/AI tools**, and a live link.
- Priority rule: **a small thing that fully works > a big thing that half works.** Cut scope before cutting quality.

## 2. The product

**One-liner:** A voice-first bookkeeping agent that lets small traders record sales and expenses by just talking, and tells them each day whether they made money.

**Users:** Small Nigerian traders (e.g. frozen-food sellers, market women, kiosk owners). Phone-first, often low literacy in English bookkeeping terms, busy, use voice notes daily, speak English/Pidgin (plus Igbo/Yoruba/Hausa).

**Problem:** Most don't keep records, so they can't tell profit from turnover, mix business and personal money, and can't show records to lenders or PAYGO/credit providers.

**Core loop (the demo must show this end to end):**
1. Trader taps a big mic button and says: *"I sell 6 carton of chicken, 45k. I pay 3k for transport."*
2. Speech is transcribed. The LLM extracts structured entries (one sale, one expense).
3. The app shows a **confirmation card**: "Sale ₦45,000 — 6 cartons chicken ✅ / Expense ₦3,000 — transport ✅" with Confirm / Edit.
4. Entries are saved to the ledger.
5. The dashboard shows **today: sales, expenses, profit**, plus the last 7 days.
6. **Daily summary**: a short, friendly plain-language recap ("Today you sold ₦45,000 and spent ₦3,000. You made ₦42,000. Chicken is your best seller this week.").

## 3. Scope

### MVP (must ship)
- [x] Sign up/login (email + password, Supabase Auth). Business name + language on onboarding. Schema: `supabase/migrations/0001_init.sql`.
- [x] Voice input (MediaRecorder → `/api/transcribe` → Groq Whisper, `src/lib/transcribe.ts`) **and** text input fallback, both in `src/components/RecordBox.tsx`.
- [x] LLM parsing into entries (`src/lib/parse.ts`, `/api/parse`; tests: `npm run test:parse`) (multiple entries per message, Naira amounts incl. "45k", "2.5k", "fifteen thousand").
- [x] Confirm/edit card before saving. Nothing saves without confirmation.
- [x] Ledger list (newest first, filter today/week/all), with delete (edit = delete + re-add for now). `/ledger`
- [x] Dashboard: today's totals on `/home`; `/insights` has the 7-day bar chart, best sellers, top expenses. Bottom nav: Record / My books / Insights.
- [x] "Ask my books" box (`/api/ask`, facts built in `src/lib/insights.ts`): questions like "How much did I spend on transport this week?" answered from the user's own data.
- [x] Daily summary generated on demand (button) in plain language (`/api/summary`).
- [x] Mobile-first, clean UI, big tap targets, Naira formatting everywhere. Installable (manifest + icons), loading skeletons, `/settings` (profile, language, `loadSampleWeek` demo data from `src/lib/sample.ts`, delete data).

### Stretch (only after MVP is deployed and working)
1. Pidgin/Igbo/Yoruba voice support beyond what the STT handles by default; reply in the user's language.
2. Telegram bot via n8n. **App side done:** `/api/bot/message`, `/api/bot/summary`, `/api/bot/users` (Bearer `BOT_SECRET`, service-role client in `src/lib/supabase/admin.ts`), Connect Telegram card on `/insights`, migration `0002_telegram.sql`. Workflow guide: `docs/n8n-telegram.md`. n8n workflows built as the single "TraderBook Agent" workflow in n8n (Daniel's instance).
3. Scheduled daily summary push at 8 pm (`/api/bot/summary`) and morning price check (`/api/bot/prices-check`), both via n8n.
4. ~~Export a monthly statement PDF~~ **Done (Day 5):** `/reports` with This month / Last month / This year / Last year (`src/lib/periods.ts`, `src/lib/reports.ts`, `src/components/ReportView.tsx`). Running periods compare like-for-like (same days of the previous period). AI recap via `/api/report-recap`; print → PDF statement. Telegram: `/month` command, and `/api/bot/summary` with `period: "last-month"` for the 1st-of-month message.
5. Customer credit tracking ("Mama Ngozi owes me 5k").

### Out of scope
Inventory management, multi-user businesses, payments, accounting standards.

### Real profit (added Day 4)
- Profit = sales − cost of goods sold − running costs (expenses that aren't `stock`). Cash (in − out) shown separately.
- Cost prices live in `item_costs` (history; latest row per item = current). Learned automatically from stock purchases with a quantity ("I buy 10 carton chicken 70k" → ₦7,000/carton), from the confirm sheet ("How much did one carton cost you?"), from price updates ("chicken don go 7,500 per carton"; parser `price_updates`), or `/prices`.
- Each sale stores `cost_kobo` frozen at save time, so later price changes don't rewrite history. Logic: `src/lib/costs.ts` (`planSave`, `saveWithCosts`), maths: `totals()` in `src/lib/money.ts`.
- Morning price check: `profiles.prices_checked_on` shared by web (`PriceCheckCard`) and Telegram. Migration `0003_costs.sql`.

### Personal spending + follow-up answers (added Day 5)
- Expense category `personal` (food they eat, family, school fees…) is excluded from running costs and profit, shown as "Money you took for yourself". Still counts in cash. `totals().leftToGrow` = profit − personal ("Left to grow your business"); if negative, the UI, bot and AI recap warn that they are eating into capital.
- When the AI asks a clarification question, the next reply is parsed with context (`FollowUp` in `src/lib/parse.ts`) and an "already saved" list so nothing is duplicated. Bot stores it in `profiles.bot_pending` for 15 min (migration `0005_bot_followup.sql`); web keeps it in `RecordBox` state.

### Recaps are lists (Day 6, Daniel's feedback)
- Traders scan lists, not paragraphs. Daily, monthly and yearly recaps (`src/lib/recap.ts`) are built in code as SOLD / COSTS / PROFIT / TAKEN FOR YOURSELF / VS previous period lists; only the final "💡" tip (max 12 words) comes from the AI, and the recap still works without it. Used by `/api/summary`, `/api/report-recap`, `/api/bot/summary`, `/summary` and `/month`.

### Corrections + mishearings (Day 6)
- The bot passes the batch saved in the last 30 min (`loadRecentBatch`) to the parser as RECENTLY SAVED; the parser returns `corrections` (edit fields or delete, by ref) for messages like "turkey not toki", "it was 18k", "remove the beer", or the answer to "how many cartons?". `applyCorrections` (`src/lib/costs.ts`) updates entries, recalculates sale cost, and learns stock cost prices.
- Each trader's known items (`loadKnownItems`) go into the Whisper prompt and the parser so sound-alikes map to real products (toki → turkey). Stock purchases without a quantity are saved and the bot asks how many.

## 4. Tech stack

- **Framework:** Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + lucide-react icons. (shadcn/ui skipped: its registry is unreachable from the build workspace; hand-rolled Tailwind components instead.)
- **DB/Auth:** Supabase (Postgres + Auth + Row Level Security).
- **LLM:** Groq (free tier, no card) via its OpenAI-compatible API, model `openai/gpt-oss-120b`, JSON mode. Anthropic Claude kept as an optional fallback if `ANTHROPIC_API_KEY` is set. Builder has no budget: stay on free tiers.
- **Speech-to-text:** Groq Whisper (`whisper-large-v3-turbo`, free tier) behind an interface `transcribe(audio): Promise<{text, language?}>` so the provider can be swapped. **Day-1 task:** test 2 providers on real Pidgin/English (and Igbo) voice notes; pick the best.
- **Charts:** Recharts.
- **Hosting:** Vercel. Deploy from day 1–2.
- Secrets live in `.env.local` only (never commit). Provide `.env.example`.

## 5. Data model (Supabase)

```sql
profiles (
  id uuid pk references auth.users,
  business_name text,
  preferred_language text default 'en',  -- en | pcm | ig | yo | ha
  created_at timestamptz default now()
)

entries (
  id uuid pk default gen_random_uuid(),
  user_id uuid references auth.users not null,
  type text check (type in ('sale','expense')) not null,
  amount_kobo bigint not null,            -- store money as integer kobo
  item text,                               -- e.g. 'chicken'
  quantity numeric,
  unit text,                               -- e.g. 'carton'
  category text,                           -- expenses: transport, stock, rent, fuel, staff, other
  note text,
  occurred_at timestamptz default now(),
  source text check (source in ('voice','text','manual')),
  raw_input text,                          -- original transcript/text
  created_at timestamptz default now()
)
```
- Enable RLS: users can only read/write their own rows.
- Index `entries(user_id, occurred_at desc)`.

## 6. LLM contract

**Parse endpoint** `POST /api/parse` → input `{ text }` → output:
```json
{
  "entries": [
    { "type": "sale", "amount_naira": 45000, "item": "chicken", "quantity": 6, "unit": "carton", "category": null, "note": null },
    { "type": "expense", "amount_naira": 3000, "item": null, "quantity": null, "unit": null, "category": "transport", "note": null }
  ],
  "needs_clarification": null
}
```
Rules for the parsing prompt:
- Understand Nigerian English and Pidgin ("I sell" = sale, "I pay/buy/spend" = expense, "k" = thousand).
- If an amount is missing or ambiguous, set `needs_clarification` to a short question instead of guessing.
- Never invent entries. Return an empty list for chit-chat.
- Keep a test file `tests/parse.cases.json` with 20+ real-style examples and expected output; run them after every prompt change.

**Ask endpoint** `POST /api/ask`: fetch the user's entries server-side, compute totals **in code**, and give the LLM the numbers. **The LLM must never do arithmetic itself.**

**Summary endpoint** `POST /api/summary`: totals computed in code → LLM writes a 2–3 sentence friendly recap in the user's preferred language.

## 7. Screens

1. **Landing:** one line of value prop, a "Start free" button, and a short demo GIF later.
2. **Onboarding:** business name, preferred language.
3. **Home (main screen):** today's profit card at the top, a big mic button, a text box, and the recent entries below.
4. **Confirm sheet:** parsed entries as cards; edit inline; Confirm all.
5. **Ledger:** list + filters, edit/delete.
6. **Insights:** 7-day chart, top items, top expense categories, the "Ask my books" box, Daily summary.

Design: mobile-first, high contrast, large text, green = money in, red = money out, ₦ everywhere, friendly copy (no accounting jargon).

## 8. Build order (commit + push after each step works)

1. Scaffold Next.js + Tailwind + shadcn; deploy the blank app to Vercel.
2. Supabase project, schema, RLS, auth (login/logout, onboarding).
3. Text input → `/api/parse` → confirm card → save → ledger list.
4. Dashboard totals + 7-day chart.
5. Voice recording + `transcribe()` → plugs into step 3.
6. Ask my books + Daily summary.
7. Design polish pass, empty states, loading/error states, seed demo account with realistic data.
8. README + write-up + credits. Record the demo.
9. Stretch features only if 1–8 are done and deployed.

## 9. How to work in this repo (instructions for Claude Code)

- Plan before coding each step; keep changes small and runnable.
- After each step: run lint/typecheck/tests, fix errors, then stop and tell me what to test manually.
- Never commit secrets. Never disable RLS to "make it work".
- Prefer simple, readable code over clever abstractions. This is a 10-day build.
- Money: integer kobo in the DB, format with `Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' })`.
- Handle failures gracefully (STT fails → offer text input; LLM fails → let the user enter manually).
- Keep `README.md` current: what it is, a live link, screenshots, the stack, setup steps, and a **Credits** section listing every library, API and AI tool used (required by the rules; include Claude Code).

## 10. Demo video plan (≤2 min)

- 0:00–0:20 **Problem:** a real trader's story (from the frozen-food business training), and why records matter.
- 0:20–1:20 **Live demo:** voice note in Pidgin → confirm card → dashboard updates → ask "how much I spend on transport this week?" → daily summary.
- 1:20–1:45 **Impact:** who it helps, and the path to credit/PAYGO access with clean records.
- 1:45–2:00 **Next steps** + the live link.
