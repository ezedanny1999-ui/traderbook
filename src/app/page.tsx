import Link from "next/link";
import { Mic, TrendingUp, MessageCircleQuestion } from "lucide-react";

const features = [
  {
    icon: Mic,
    title: "Just talk",
    text: "Say “I sell 6 carton of chicken, 45k” and it’s recorded. English or Pidgin.",
  },
  {
    icon: TrendingUp,
    title: "Know your profit",
    text: "See today’s sales, expenses and what you actually made, every day.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Ask your books",
    text: "“How much I spend on transport this week?” Get the answer in seconds.",
  },
];

export default function Home() {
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
        The bookkeeping assistant for small traders. No forms, no accounting
        words. Just send a voice note.
      </p>

      <Link
        href="/login"
        className="mt-8 flex h-14 items-center justify-center rounded-2xl bg-brand text-lg font-semibold text-white shadow-sm active:scale-[0.99]"
      >
        Start free
      </Link>

      <ul className="mt-10 space-y-4">
        {features.map(({ icon: Icon, title, text }) => (
          <li
            key={title}
            className="flex gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand">
              <Icon size={22} />
            </span>
            <div>
              <h2 className="font-semibold">{title}</h2>
              <p className="text-foreground/70">{text}</p>
            </div>
          </li>
        ))}
      </ul>

      <p className="mt-auto pt-10 text-center text-sm text-foreground/50">
        Built for Zura Hack 2026 · AI &amp; agents track
      </p>
    </main>
  );
}
