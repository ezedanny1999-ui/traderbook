# TraderBook

**Talk your sales. Know your profit.**

TraderBook is a voice-first bookkeeping agent for small Nigerian traders. A trader sends a voice note like *"I sell 6 carton of chicken, 45k. I pay 3k for transport"*. The agent records the sale and the expense, and every day it shows whether they made money.

Built for **Zura Hack: Beta Edition** (AI & agents track).

- **Live app:** https://traderbook-swart.vercel.app
- **Demo video:** _coming soon_

## Status

- [x] Step 1: Next.js + Tailwind scaffold, landing page
- [x] Step 2: Supabase auth + database (email login, onboarding, RLS-protected tables)
- [x] Step 3: Text entry → AI parsing → confirm → ledger (needs `GROQ_API_KEY` — free — in Vercel)
- [x] Step 4: Insights page: 7-day chart, best sellers, top expenses
- [x] Step 5: Voice input (Groq Whisper, free)
- [x] Real profit: sales − cost of goods − running costs; cost prices learned from purchases; morning price check
- [x] Polish: installable app (icon + manifest), loading skeletons, settings (name, language, sample week for demos, delete data), new landing page
- [x] Step 6: Ask my books + daily summary (AI reads totals computed in code)

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in your keys
npm run dev
```

## Stack

Next.js (App Router, TypeScript), Tailwind CSS, lucide-react icons, Supabase (Auth + Postgres with Row Level Security), Groq API (free tier; `openai/gpt-oss-120b` for parsing, Whisper for voice) with optional Anthropic Claude fallback (`@anthropic-ai/sdk`), Vercel hosting.

## Credits

- [Next.js](https://nextjs.org), [React](https://react.dev), [Tailwind CSS](https://tailwindcss.com), [lucide-react](https://lucide.dev), [Recharts](https://recharts.org), [Supabase](https://supabase.com) (`@supabase/supabase-js`, `@supabase/ssr`)
- Built with the help of **Claude Code** (Anthropic) as an AI coding assistant.
