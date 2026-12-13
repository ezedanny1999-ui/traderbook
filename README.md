# TraderBook

**Talk your sales. Know your profit.**

TraderBook is a voice-first AI bookkeeping agent for small Nigerian traders. A trader sends a voice note or a text in English or Pidgin, such as *"I sell 6 carton chicken 45k, I pay 3k transport"*, and TraderBook records it, works out the **real profit** (not just cash in hand), and reports back every day, on the web and on Telegram.

Built solo by **Daniel Eze** for **Zura Hack: Beta Edition** (AI & agents track).

- **Live app:** https://traderbook-swart.vercel.app
- **Telegram bot:** [@TraderBookNGBot](https://t.me/TraderBookNGBot), connected from the app under Insights → Connect Telegram
- **Demo video:** [Watch on X](https://x.com/danbuilt_it/status/2132097841673937201)

## The problem

Most market traders keep no records. They see money coming in but can't tell sales from profit, they pay for food and family from the same drawer as the business, and they have no history to show a lender or a pay-small-small (PAYGO) provider. Bookkeeping apps expect forms and accounting words; traders already send voice notes all day.

## What it does

1. **Talk.** Tap the mic, or send a voice note on Telegram. English and Pidgin work.
2. **The agent understands.** It splits one message into sales, expenses and price changes. When something is missing, it asks a short question (*"How much you collect for the chicken?"*) instead of guessing, and remembers the question so the trader can just answer *"47k"*.
3. **Real profit.** Profit = sales − cost of the goods sold − running costs. TraderBook learns cost prices from purchases (*"I buy 10 carton chicken 200k"* → ₦20,000 a carton) and asks each morning whether prices changed. Each sale keeps the cost price of its day.
4. **Business and personal money apart.** Food the trader eats, school fees and family spending count as *money taken for yourself*: they leave the cash but don't reduce business profit. TraderBook shows what's **left to grow the business** and warns when the trader takes more than the business made.
5. **Reports back.** *Ask my books* answers questions like *"How much I spend on transport this week?"*. Insights shows a 7-day chart, best sellers and biggest costs. Every evening at 8pm the trader gets a plain-language recap on Telegram.
6. **Monthly and yearly reports.** Sales, cost of goods, running costs, real profit and what's left to grow the business, compared with the previous month or year (like-for-like while a month is still running), with an AI summary and a statement the trader can download as a PDF and show a lender. On the 1st of each month the Telegram bot sends last month's summary.

## How it's built

```
Trader ──voice/text──► Web app (Next.js on Vercel) ──┐
Trader ──voice/text──► Telegram ─► n8n workflow ─────┤
                                                     ▼
                                     TraderBook API (Next.js route handlers)
                                     ├─ Groq Whisper: speech → text
                                     ├─ Groq gpt-oss-120b: text → entries, answers, recaps
                                     ├─ Money maths in TypeScript (never by the AI)
                                     └─ Supabase Postgres + Auth (row-level security)
```

- **The AI never does arithmetic.** Totals, cost of goods, profit and "left to grow" are calculated in code (`src/lib/money.ts`, `src/lib/costs.ts`, `src/lib/insights.ts`). The model only turns speech into structured entries and puts calculated figures into words.
- **Nothing is saved without a check.** In the web app the trader confirms each entry; on Telegram every save is shown back with an `/undo`.
- **One brain, two channels.** The web app and the Telegram agent call the same code, so their numbers always agree.
- **Telegram agent (n8n):** one workflow, "TraderBook Agent", with three parts: chatting with traders, the 8pm recap and the 7:30am price check. See [`docs/n8n-telegram.md`](docs/n8n-telegram.md).
- **Privacy:** Supabase row-level security means each trader can only read and change their own books. The bot endpoints require a secret token.

### Key files

| Path | What it does |
| --- | --- |
| `src/components/RecordBox.tsx` | Mic + text input, confirm sheet, follow-up questions |
| `src/lib/parse.ts` | AI parsing of messages into entries and price updates |
| `src/lib/costs.ts` | Learning cost prices, cost of goods on each sale |
| `src/lib/money.ts` | All money maths: profit, cash, personal, left to grow |
| `src/lib/agent.ts` | "Ask my books", daily, monthly and yearly recaps |
| `src/lib/reports.ts`, `src/lib/periods.ts` | Monthly and yearly reports in Lagos time |
| `src/app/api/bot/*` | Endpoints the n8n Telegram agent calls |
| `supabase/migrations/` | Database schema and security rules |
| `tests/parse.cases.json` | Real-style trader messages used to test the AI |

## Run it yourself

```bash
npm install
cp .env.example .env.local   # add GROQ_API_KEY (free at console.groq.com)
npm run dev
```

1. Create a Supabase project and run the files in `supabase/migrations/` in order in the SQL Editor. Turn off "Confirm email" under Authentication for instant sign-up.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or edit `src/lib/supabase/config.ts`).
3. For Telegram: set `BOT_SECRET` and `SUPABASE_SERVICE_ROLE_KEY`, create a bot with @BotFather, and build the n8n workflow described in `docs/n8n-telegram.md`.
4. Test the AI parser against real-style messages: `npm run test:parse` (needs `GROQ_API_KEY`).

## Credits

All project code was written during the hackathon (7–20 December 2026).

- **AI:** [Groq](https://groq.com) API (free tier): Whisper large-v3-turbo for speech-to-text, and gpt-oss-120b (OpenAI's open-weight model) for understanding entries, answering questions and writing recaps.
- **AI coding assistant:** Claude Code by Anthropic, used to plan, write and test the code and the n8n workflow.
- **Automation:** [n8n](https://n8n.io) for the Telegram agent, the evening recap, the morning price check and the monthly report; [Telegram Bot API](https://core.telegram.org/bots/api).
- **Data and hosting:** [Supabase](https://supabase.com) (`@supabase/supabase-js`, `@supabase/ssr`), [Vercel](https://vercel.com).
- **Demo video:** made with Claude (Anthropic) and [FFmpeg](https://ffmpeg.org); voiceover generated with [Google AI Studio](https://aistudio.google.com) text-to-speech; edited in [CapCut](https://www.capcut.com) with background music from the CapCut library.
- **Libraries:** [Next.js](https://nextjs.org), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com), [Recharts](https://recharts.org), [lucide-react](https://lucide.dev), [Anthropic SDK](https://github.com/anthropics/anthropic-sdk-typescript) (optional fallback AI provider, not active in the live app).

## What's next

- Pilot with women frozen-food sellers from the builder's business training programme; improve Pidgin and Igbo voice accuracy from their real voice notes.
- A WhatsApp channel, since most traders live there.
- Tracking customers who buy on credit ("Mama Ngozi owes me 5k").
