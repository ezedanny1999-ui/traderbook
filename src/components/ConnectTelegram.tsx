"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { createTelegramLinkCode } from "@/app/actions";

// Public bot username (not a secret). An env var can override it.
const BOT = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || "TraderBookNGBot";

export default function ConnectTelegram({ linked }: { linked: boolean }) {
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function getCode() {
    setLoading(true);
    setError(null);
    const result = await createTelegramLinkCode();
    setLoading(false);
    if ("error" in result) setError(result.error);
    else setCode(result.code);
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Send className="text-[#229ED9]" size={20} /> Record from Telegram
      </h2>
      {linked && !code ? (
        <p className="mt-2 flex items-center gap-2 text-money-in">
          <CheckCircle2 size={18} /> Connected. Send voice notes to {BOT ? `@${BOT}` : "the bot"} any time.
        </p>
      ) : (
        <p className="mt-1 text-sm text-foreground/60">
          Send voice notes to our Telegram bot and they land in your books. You also get a recap every evening.
        </p>
      )}

      {code ? (
        <div className="mt-4 rounded-2xl bg-background p-4 text-center">
          <p className="text-sm text-foreground/60">Your code (valid 30 minutes)</p>
          <p className="mt-1 font-mono text-3xl font-extrabold tracking-[0.3em]">{code}</p>
          {BOT ? (
            <a
              href={`https://t.me/${BOT}?start=${code}`}
              target="_blank"
              rel="noreferrer"
              className="mt-4 flex h-12 items-center justify-center gap-2 rounded-xl bg-[#229ED9] font-semibold text-white"
            >
              <Send size={18} /> Open Telegram
            </a>
          ) : (
            <p className="mt-3 text-sm text-foreground/70">Send this code to the TraderBook bot on Telegram.</p>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={getCode}
          disabled={loading}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#229ED9] font-semibold text-white disabled:opacity-60"
        >
          {loading && <Loader2 className="animate-spin" size={18} />}
          {linked ? "Connect a different Telegram" : "Connect Telegram"}
        </button>
      )}
      {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-money-out">{error}</p>}
    </section>
  );
}
