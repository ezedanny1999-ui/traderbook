import { NextResponse } from "next/server";
import { loadBooks } from "@/lib/data";
import { buildFacts } from "@/lib/insights";
import { complete, LANGUAGE_NAMES } from "@/lib/llm";

export async function POST() {
  const books = await loadBooks();
  if (!books) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const facts = buildFacts(books.entries);
  const today = facts.periods[0];
  if (today.number_of_sales + today.number_of_expenses === 0) {
    return NextResponse.json({
      summary: "Nothing recorded today yet. Tap the mic and tell me what you sold or spent.",
    });
  }

  const system = `You write a short end-of-day recap for "${books.businessName}", a small Nigerian trader.
Use ONLY the FACTS JSON. Numbers are already calculated: copy them exactly, never calculate anything yourself.
Write 2-3 short, warm sentences in ${LANGUAGE_NAMES[books.language] ?? "simple English"}:
1) what came in and went out today and the profit (or loss) for today,
2) one useful observation from this week (e.g. best-selling item or biggest expense),
3) optionally one gentle, practical tip.
No markdown, no greeting line, no accounting jargon.

FACTS:
${JSON.stringify(facts)}`;

  try {
    const summary = await complete(system, "Write today's recap.");
    return NextResponse.json({ summary });
  } catch (err) {
    console.error("summary failed", err);
    return NextResponse.json(
      { error: "The AI helper is not available right now. Try again in a minute." },
      { status: 503 },
    );
  }
}
