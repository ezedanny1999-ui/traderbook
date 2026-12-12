"use client";

import { useState } from "react";
import { Loader2, Printer, Sparkles } from "lucide-react";

/** AI recap for the period + a button that prints the statement (or saves it as PDF). */
export default function ReportActions({ period, label }: { period: string; label: string }) {
  const [recap, setRecap] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/report-recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong.");
      else setRecap(data.recap);
    } catch {
      setError("No connection. Check your internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className={`rounded-3xl bg-gradient-to-br from-brand to-[#1b6b47] p-5 text-white shadow-sm print:bg-none print:p-0 print:text-black print:shadow-none ${recap ? "" : "print:hidden"}`}>
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Sparkles size={20} className="print:hidden" /> How did {label} go?
        </h2>
        {recap ? (
          <p className="mt-3 whitespace-pre-line rounded-2xl bg-white/10 p-4 text-base leading-relaxed print:bg-transparent print:p-0">{recap}</p>
        ) : (
          <p className="mt-2 text-white/75 print:hidden">A quick list: sold, costs, profit, and how it compares.</p>
        )}
        {error && <p className="mt-3 rounded-xl bg-white/15 p-3 print:hidden">{error}</p>}
        <button
          type="button"
          onClick={generate}
          disabled={loading}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-semibold text-brand disabled:opacity-70 print:hidden"
        >
          {loading && <Loader2 className="animate-spin" size={18} />}
          {recap ? "Refresh summary" : "Give me the summary"}
        </button>
      </section>

      <button
        type="button"
        onClick={() => window.print()}
        className="flex h-12 items-center justify-center gap-2 rounded-xl bg-white font-semibold text-brand ring-1 ring-brand/30 print:hidden"
      >
        <Printer size={18} /> Download statement (PDF)
      </button>
    </>
  );
}
