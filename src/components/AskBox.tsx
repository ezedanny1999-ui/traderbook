"use client";

import { useState } from "react";
import { Loader2, MessageCircleQuestion, Send } from "lucide-react";

const SUGGESTIONS = [
  "How much I spend on transport this week?",
  "Which item sell pass this week?",
  "Did I make profit yesterday?",
];

export default function AskBox() {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function ask(q: string = question) {
    if (!q.trim()) return;
    setLoading(true);
    setError(null);
    setAnswer(null);
    setAsked(q);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error ?? "Something went wrong.");
      else setAnswer(data.answer);
      setQuestion("");
    } catch {
      setError("No connection. Check your internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <MessageCircleQuestion className="text-brand" size={22} /> Ask my books
      </h2>
      <p className="text-sm text-foreground/60">Ask anything about your money, in your own words.</p>

      {asked && (
        <div className="mt-4 space-y-2">
          <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2 text-white">{asked}</p>
          <div className="w-fit max-w-[90%] whitespace-pre-line rounded-2xl rounded-bl-md bg-background px-4 py-3">
            {loading ? (
              <Loader2 className="animate-spin text-brand" size={20} />
            ) : error ? (
              <span className="text-money-out">{error}</span>
            ) : (
              answer
            )}
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
        className="mt-4 flex gap-2"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          placeholder="e.g. How much I sell today?"
          className="h-12 min-w-0 flex-1 rounded-xl border border-black/10 px-3 outline-none focus:border-brand"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Ask"
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand text-white disabled:opacity-50"
        >
          <Send size={20} />
        </button>
      </form>

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            disabled={loading}
            className="rounded-full bg-background px-3 py-1.5 text-left text-sm text-foreground/70"
          >
            {s}
          </button>
        ))}
      </div>
    </section>
  );
}
