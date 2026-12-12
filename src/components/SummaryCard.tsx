"use client";

import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";

export default function SummaryCard() {
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/summary", { method: "POST" });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong.");
      else setSummary(data.summary);
    } catch {
      setError("No connection. Check your internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-3xl bg-gradient-to-br from-brand to-[#1b6b47] p-5 text-white shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Sparkles size={20} /> How did today go?
      </h2>
      {summary ? (
        <p className="mt-3 whitespace-pre-line rounded-2xl bg-white/10 p-4 text-base leading-relaxed">{summary}</p>
      ) : (
        <p className="mt-2 text-white/75">A quick list of today: what you sold, what it cost, your profit.</p>
      )}
      {error && <p className="mt-3 rounded-xl bg-white/15 p-3">{error}</p>}
      <button
        type="button"
        onClick={generate}
        disabled={loading}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-semibold text-brand disabled:opacity-70"
      >
        {loading && <Loader2 className="animate-spin" size={18} />}
        {summary ? "Refresh summary" : "Give me today's summary"}
      </button>
    </section>
  );
}
