import Link from "next/link";
import { Mic, MessageCircleQuestion, Send, Sparkles, TrendingUp } from "lucide-react";

const steps = [
  {
    icon: Mic,
    title: "Talk",
    text: "“I sell 6 carton chicken 45k, I pay 3k transport.” English or Pidgin.",
  },
  {
    icon: Sparkles,
    title: "TraderBook understands",
    text: "The AI splits it into a sale and an expense. You check and tap Save.",
  },
  {
    icon: TrendingUp,
    title: "Know your real profit",
    text: "Sales minus what the goods cost you minus running costs. Not just cash in hand.",
  },
];

const extras = [
  {
    icon: MessageCircleQuestion,
    title: "Ask your books",
    text: "“How much I spend on transport this week?” Answered in seconds.",
  },
  {
    icon: Send,
    title: "Works on Telegram too",
    text: "Send a voice note to the bot. Get your recap every evening.",
  },
];

export default function Landing() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 py-10">
      <div className="flex items-center gap-2 text-brand">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-lg font-bold text-white">
          ₦
        </span>
        <span className="text-xl font-bold">TraderBook</span>
      </div>

      <h1 className="mt-10 text-4xl font-extrabold leading-tight">
        Talk your sales.
        <br />
        <span className="text-brand">Know your profit.</span>
      </h1>
      <p className="mt-4 text-lg text-foreground/75">
        The bookkeeping assistant for small traders. No forms, no accounting words. Just send a voice note.
      </p>

      <Link
        href="/login"
        className="mt-8 flex h-14 items-center justify-center rounded-2xl bg-brand text-lg font-semibold text-white shadow-sm active:scale-[0.99]"
      >
        Start free
      </Link>
      <Link href="/login?mode=signin" className="mt-3 text-center font-medium text-brand">
        I already have an account
      </Link>

      {/* What the trader sees */}
      <div className="mt-10 rounded-3xl bg-brand p-5 text-white shadow-lg" aria-hidden="true">
        <p className="text-sm text-white/70">🎤 I heard: “I sell 6 carton chicken 45k, I pay 3k transport”</p>
        <div className="mt-3 space-y-2">
          <div className="flex justify-between rounded-xl bg-white/10 px-3 py-2">
            <span>6 carton chicken</span>
            <span className="font-bold">+₦45,000</span>
          </div>
          <div className="flex justify-between rounded-xl bg-white/10 px-3 py-2">
            <span>Transport</span>
            <span className="font-bold">−₦3,000</span>
          </div>
        </div>
        <p className="mt-3 text-sm text-white/80">
          Cost of the chicken ₦42,000 · <span className="font-bold text-white">Real profit ₦0</span>
        </p>
        <p className="mt-1 text-xs text-white/60">You sold a lot, but transport ate your profit. Now you know.</p>
      </div>

      <h2 className="mt-12 text-2xl font-extrabold">How it works</h2>
      <ol className="mt-4 space-y-3">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand">
              <Icon size={22} />
            </span>
            <div>
              <h3 className="font-semibold">
                {i + 1}. {title}
              </h3>
              <p className="text-foreground/70">{text}</p>
            </div>
          </li>
        ))}
      </ol>

      <ul className="mt-6 grid gap-3">
        {extras.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand">
              <Icon size={22} />
            </span>
            <div>
              <h3 className="font-semibold">{title}</h3>
              <p className="text-foreground/70">{text}</p>
            </div>
          </li>
        ))}
      </ul>

      <section className="mt-10 rounded-3xl bg-white p-5 ring-1 ring-black/5">
        <h2 className="text-lg font-bold">Why it matters</h2>
        <p className="mt-2 text-foreground/75">
          Most small traders don&apos;t keep records, so they can&apos;t tell sales from profit, and they
          can&apos;t show a lender or a pay-small-small provider proof that their business works. TraderBook
          builds that record from the way they already talk.
        </p>
      </section>

      <Link
        href="/login"
        className="mt-8 flex h-14 items-center justify-center rounded-2xl bg-brand text-lg font-semibold text-white"
      >
        Start free
      </Link>

      <p className="mt-10 text-center text-sm text-foreground/50">Built for Zura Hack 2026 · AI &amp; agents track</p>
    </main>
  );
}
