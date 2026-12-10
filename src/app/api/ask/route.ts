import { NextResponse } from "next/server";
import { loadBooks } from "@/lib/data";
import { buildFacts } from "@/lib/insights";
import { complete, LANGUAGE_NAMES } from "@/lib/llm";

export async function POST(request: Request) {
  const books = await loadBooks();
  if (!books) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim().slice(0, 300) : "";
  if (!question) return NextResponse.json({ error: "Type a question first." }, { status: 400 });

  if (books.entries.length === 0) {
    return NextResponse.json({
      answer: "You haven't recorded anything yet. Add a sale or expense first, then ask me again.",
    });
  }

  const facts = buildFacts(books.entries);
  const system = `You are the friendly assistant inside TraderBook, helping "${books.businessName}", a small Nigerian trader, understand their own books.
Answer the trader's question using ONLY the FACTS JSON below. All totals are already calculated: copy numbers exactly as written and never add, subtract or calculate anything yourself.
If the facts don't contain the answer, say so plainly and suggest what they could record. Data only covers the last 30 days.
Reply in ${LANGUAGE_NAMES[books.language] ?? "simple English"}, unless the trader writes in another language; then reply in theirs. Keep it to 1-3 short sentences, warm and simple, no accounting jargon, no markdown.

FACTS:
${JSON.stringify(facts)}`;

  try {
    const answer = await complete(system, question);
    return NextResponse.json({ answer: answer || "Sorry, I couldn't work that out. Try asking another way." });
  } catch (err) {
    console.error("ask failed", err);
    return NextResponse.json(
      { error: "The AI helper is not available right now. Try again in a minute." },
      { status: 503 },
    );
  }
}
